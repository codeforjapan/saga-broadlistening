import { OAuthConsentPage } from "@/features/mcp/server/components/oauth-consent-page";

type Props = {
  searchParams: Promise<{ authorization_id?: string; error?: string }>;
};

export default async function Page({ searchParams }: Props) {
  const { authorization_id, error } = await searchParams;
  return <OAuthConsentPage authorizationId={authorization_id} error={error} />;
}
