import { BillContentsEditForm } from "@/features/bills-edit/client/components/bill-contents-edit-form";
import { getBillById } from "@/features/bills-edit/server/loaders/get-bill-by-id";
import { getBillContents } from "@/features/bills-edit/server/loaders/get-bill-contents";
import { getIsParentPolicy } from "@/features/bills-edit/server/loaders/get-is-parent-policy";

interface BillContentsEditPageProps {
  params: Promise<{ id: string }>;
}

export default async function BillContentsEditPage({
  params,
}: BillContentsEditPageProps) {
  const { id } = await params;

  // 施策とコンテンツを並行取得
  const [billResult, billContents, isParentPolicy] = await Promise.all([
    getBillById(id),
    getBillContents(id),
    getIsParentPolicy(id),
  ]);

  if (!billResult) {
    throw new Error("施策が見つかりません");
  }

  const bill = billResult;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        施策コンテンツ編集
      </h1>
      <BillContentsEditForm
        bill={bill}
        billContents={billContents}
        isParentPolicy={isParentPolicy}
      />
    </div>
  );
}
