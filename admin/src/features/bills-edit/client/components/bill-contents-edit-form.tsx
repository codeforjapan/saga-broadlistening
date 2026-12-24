"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { routes } from "@/lib/routes";

import { updateBillContents } from "../../server/actions/update-bill-contents";
import type { Bill } from "../../shared/types";
import type {
  BillContent,
  BillContentsUpdateInput,
  DifficultyLevel,
} from "../../shared/types/bill-contents";
import {
  billContentsUpdateSchema,
  DIFFICULTY_LEVELS,
} from "../../shared/types/bill-contents";

interface BillContentsEditFormProps {
  bill: Bill;
  billContents: BillContent[];
  /** 親施策は要約と内容の出る場所が違うので、説明を足す */
  isParentPolicy: boolean;
}

export function BillContentsEditForm({
  bill,
  billContents,
  isParentPolicy,
}: BillContentsEditFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // BillContent配列を難易度別のオブジェクトに変換
  const contentsByDifficulty = billContents.reduce(
    (acc, content) => {
      acc[content.difficulty_level as DifficultyLevel] = content;
      return acc;
    },
    {} as Record<DifficultyLevel, BillContent>
  );

  // 難易度別のデフォルト値を生成する共通関数
  const getContentForDifficulty = (difficulty: DifficultyLevel) => ({
    title: contentsByDifficulty[difficulty]?.title || "",
    summary: contentsByDifficulty[difficulty]?.summary || "",
    content: contentsByDifficulty[difficulty]?.content || "",
  });

  // フォームのデフォルト値を生成
  const defaultValues = {
    normal: getContentForDifficulty("normal"),
    hard: getContentForDifficulty("hard"),
  };

  const form = useForm({
    resolver: zodResolver(billContentsUpdateSchema),
    defaultValues,
  });

  async function onSubmit(data: BillContentsUpdateInput) {
    setIsSubmitting(true);
    setError(null);

    const result = await updateBillContents(bill.id, data);

    if (result.success) {
      toast.success("施策コンテンツを更新しました");
    } else {
      setError(result.error);
      toast.error("更新に失敗しました");
    }

    setIsSubmitting(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>施策コンテンツ編集</CardTitle>
        <p className="text-sm text-gray-600">{bill.name}</p>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <Tabs defaultValue="normal" className="">
              <TabsList className="grid w-full grid-cols-2">
                {DIFFICULTY_LEVELS.map((level) => (
                  <TabsTrigger key={level.value} value={level.value}>
                    {level.label}
                  </TabsTrigger>
                ))}
              </TabsList>

              {DIFFICULTY_LEVELS.map((level) => (
                <TabsContent
                  key={level.value}
                  value={level.value}
                  className="space-y-6"
                >
                  <FormField
                    control={form.control}
                    name={`${level.value}.title`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>タイトル</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormDescription>
                          {level.label}
                          レベル向けのタイトルを入力してください（任意・最大200文字）
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name={`${level.value}.summary`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>要約</FormLabel>
                        <FormControl>
                          <Textarea {...field} className="min-h-[100px]" />
                        </FormControl>
                        <FormDescription>
                          {level.label}
                          レベル向けの要約を入力してください（任意・最大500文字）
                          {isParentPolicy && (
                            <span className="mt-1 block">
                              公開中の子施策がある施策では、要約はTOPのカードの説明文になり、施策ページには表示されません。SNSでシェアしたときの説明文にも使います。
                            </span>
                          )}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name={`${level.value}.content`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>内容</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            className="min-h-[400px] font-mono text-sm"
                          />
                        </FormControl>
                        <FormDescription>
                          {level.label}
                          レベル向けの内容をMarkdown形式で入力してください（任意・最大50000文字）
                          {isParentPolicy && (
                            <span className="mt-1 block">
                              公開中の子施策がある施策では、先頭に書いた見出しと文が、施策ページの画像のすぐ下に表示されます。
                            </span>
                          )}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>
              ))}
            </Tabs>

            {error && (
              <div className="rounded-md bg-yellow-400/20 p-4 text-sm text-system-warning">
                {error}
              </div>
            )}

            <div className="flex items-center gap-4">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "保存中..." : "保存"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push(routes.bills() as Route)}
                disabled={isSubmitting}
              >
                キャンセル
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
