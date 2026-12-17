import { Match, Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { createTestTopicAnalysisStack } from "./test-support";

describe("TopicAnalysisStack", () => {
  it("NAT Gatewayを作らずパブリックサブネットのみのVPCを構成する", () => {
    const { topicAnalysisStack } = createTestTopicAnalysisStack("Test1", "stg");

    const template = Template.fromStack(topicAnalysisStack);

    template.resourceCountIs("AWS::EC2::NatGateway", 0);
    template.hasResourceProperties("AWS::EC2::Subnet", {
      MapPublicIpOnLaunch: true,
    });
  });

  it("ECRリポジトリをイメージスキャン有効・ライフサイクルルール付きで作成する", () => {
    const { topicAnalysisStack, envConfig } = createTestTopicAnalysisStack(
      "Test2",
      "stg"
    );

    const template = Template.fromStack(topicAnalysisStack);

    template.hasResourceProperties("AWS::ECR::Repository", {
      RepositoryName: `mirai-gikai-topic-analysis-worker-${envConfig.envName}`,
      ImageScanningConfiguration: { ScanOnPush: true },
      LifecyclePolicy: Match.objectLike({}),
    });
  });

  it("ECRリポジトリのリソースポリシーでGitHub Actionsのpushを許可する", () => {
    const { topicAnalysisStack } = createTestTopicAnalysisStack("Test2b", "stg");

    const template = Template.fromStack(topicAnalysisStack);

    template.hasResourceProperties("AWS::ECR::Repository", {
      RepositoryPolicyText: Match.objectLike({
        Statement: Match.arrayWith([
          Match.objectLike({
            Sid: "AllowGitHubActionsPush",
            Effect: "Allow",
            Action: Match.arrayWith(["ecr:PutImage"]),
          }),
        ]),
      }),
    });
  });

  it("GitHub Actionsのpush時のマニフェスト確認（HEAD）用にecr:BatchGetImageを許可する", () => {
    const { topicAnalysisStack } = createTestTopicAnalysisStack("Test2c", "stg");

    const template = Template.fromStack(topicAnalysisStack);

    template.hasResourceProperties("AWS::ECR::Repository", {
      RepositoryPolicyText: Match.objectLike({
        Statement: Match.arrayWith([
          Match.objectLike({
            Sid: "AllowGitHubActionsPush",
            Action: Match.arrayWith(["ecr:BatchGetImage"]),
          }),
        ]),
      }),
    });
  });

  it("タスクロールにBedrock呼び出しポリシーをアタッチする", () => {
    const { topicAnalysisStack, envConfig } = createTestTopicAnalysisStack(
      "Test3",
      "stg"
    );

    const template = Template.fromStack(topicAnalysisStack);

    const role = template.findResources("AWS::IAM::Role", {
      Properties: {
        RoleName: `mirai-gikai-topic-analysis-task-${envConfig.envName}`,
      },
    });
    const [taskRole] = Object.values(role);
    expect(taskRole.Properties.AssumeRolePolicyDocument.Statement).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          Effect: "Allow",
          Principal: { Service: "ecs-tasks.amazonaws.com" },
        }),
      ])
    );
    expect(taskRole.Properties.ManagedPolicyArns).toHaveLength(1);
  });

  it("Compute EnvironmentがNATなしのパブリックサブネットでFargate構成になっている", () => {
    const { topicAnalysisStack, envConfig } = createTestTopicAnalysisStack(
      "Test4",
      "stg"
    );

    const template = Template.fromStack(topicAnalysisStack);

    template.hasResourceProperties("AWS::Batch::ComputeEnvironment", {
      ComputeEnvironmentName: `mirai-gikai-topic-analysis-${envConfig.envName}`,
      Type: "managed",
      ComputeResources: Match.objectLike({
        Type: "FARGATE",
        MaxvCpus: 4,
      }),
    });
  });

  it("Job Queueが唯一のCompute Environmentに紐づく", () => {
    const { topicAnalysisStack, envConfig } = createTestTopicAnalysisStack(
      "Test5",
      "stg"
    );

    const template = Template.fromStack(topicAnalysisStack);

    template.hasResourceProperties("AWS::Batch::JobQueue", {
      JobQueueName: `mirai-gikai-topic-analysis-${envConfig.envName}`,
      ComputeEnvironmentOrder: Match.arrayWith([
        Match.objectLike({ Order: 1 }),
      ]),
    });
  });

  it("Job Definitionがvcpu1・memory2048で、既定コマンドがanalyze-allのコンテナを持つ", () => {
    const { topicAnalysisStack, envConfig } = createTestTopicAnalysisStack(
      "Test6",
      "stg"
    );

    const template = Template.fromStack(topicAnalysisStack);

    template.hasResourceProperties("AWS::Batch::JobDefinition", {
      JobDefinitionName: `mirai-gikai-topic-analysis-worker-${envConfig.envName}`,
      PlatformCapabilities: ["FARGATE"],
      ContainerProperties: Match.objectLike({
        Command: ["--mode=analyze-all"],
        NetworkConfiguration: { AssignPublicIp: "ENABLED" },
        ResourceRequirements: Match.arrayWith([
          Match.objectLike({ Type: "MEMORY", Value: "2048" }),
          Match.objectLike({ Type: "VCPU", Value: "1" }),
        ]),
        Environment: Match.arrayWith([
          { Name: "AWS_REGION", Value: "ap-northeast-1" },
          { Name: "AI_ALLOWED_PROVIDERS", Value: "bedrock" },
        ]),
        Secrets: Match.arrayWith([
          Match.objectLike({ Name: "SUPABASE_URL" }),
          Match.objectLike({ Name: "SUPABASE_SECRET_KEY" }),
        ]),
      }),
    });
  });

  it("EventBridge Schedulerのcron式・タイムゾーン・Batch SubmitJobターゲットが正しい", () => {
    const { topicAnalysisStack, envConfig } = createTestTopicAnalysisStack(
      "Test7",
      "stg"
    );

    const template = Template.fromStack(topicAnalysisStack);

    // InputはARNのトークン（jobQueueのFn::GetAtt・AWS::Partition）を含むためFn::Joinに
    // なる。固定文字列部分だけを正規表現で照合する。
    // キー名はPascalCase（実機デプロイでcamelCaseだと拒否されることを確認済み）。
    template.hasResourceProperties("AWS::Scheduler::Schedule", {
      ScheduleExpression: "cron(0 6 * * ? *)",
      ScheduleExpressionTimezone: "Asia/Tokyo",
      State: "DISABLED",
      Target: Match.objectLike({
        Arn: "arn:aws:scheduler:::aws-sdk:batch:submitJob",
        Input: {
          "Fn::Join": [
            "",
            Match.arrayWith([
              Match.stringLikeRegexp(
                `"JobName":"topic-analysis-analyze-all-${envConfig.envName}"`
              ),
              // JobDefinitionはリビジョン番号を含まないARNで指定する
              Match.stringLikeRegexp(
                String.raw`:job-definition/mirai-gikai-topic-analysis-worker-${envConfig.envName}","ContainerOverrides":\{"Command":\["--mode=analyze-all"\]\}\}`
              ),
            ]),
          ],
        },
      }),
    });
    expect(envConfig.topicAnalysisSchedulerEnabled).toBe(false);
  });

  it("EventBridge Schedulerロールのbatch:SubmitJobがワイルドカードでなくJobQueue/JobDefinitionに限定される", () => {
    const { topicAnalysisStack } = createTestTopicAnalysisStack("Test8", "stg");

    const template = Template.fromStack(topicAnalysisStack);

    template.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Sid: "SubmitTopicAnalysisJob",
            Effect: "Allow",
            Action: "batch:SubmitJob",
            Resource: Match.not(Match.arrayWith(["*"])),
          }),
        ]),
      },
    });
  });

  it("Job Queue/Job Definition ARNをCfnOutputとして出力する", () => {
    const { topicAnalysisStack, envConfig } = createTestTopicAnalysisStack(
      "Test10",
      "stg"
    );

    const template = Template.fromStack(topicAnalysisStack);

    template.hasOutput("JobQueueArnOutput", {
      Export: {
        Name: `MiraiGikaiTopicAnalysisJobQueueArn-${envConfig.envName}`,
      },
    });
    // Job Definition ARNはリビジョン番号を含まない形で出力する
    template.hasOutput("JobDefinitionArnOutput", {
      Value: {
        "Fn::Join": [
          "",
          [
            "arn:",
            { Ref: "AWS::Partition" },
            `:batch:${envConfig.region}:${envConfig.account}:job-definition/mirai-gikai-topic-analysis-worker-${envConfig.envName}`,
          ],
        ],
      },
      Export: {
        Name: `MiraiGikaiTopicAnalysisJobDefinitionArn-${envConfig.envName}`,
      },
    });
  });

  it("prd環境ではEventBridge Schedulerが有効(ENABLED)になっている", () => {
    const { topicAnalysisStack, envConfig } = createTestTopicAnalysisStack(
      "Test9",
      "prd"
    );

    const template = Template.fromStack(topicAnalysisStack);

    expect(envConfig.topicAnalysisSchedulerEnabled).toBe(true);
    template.hasResourceProperties("AWS::Scheduler::Schedule", {
      State: "ENABLED",
    });
  });
});
