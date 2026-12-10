import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { routes } from "@/lib/routes";
import { getErrorMessage } from "@/lib/utils/get-error-message";
import type { LoginFormData } from "../../shared/types";
import { signIn } from "../lib/auth-client";

/** @param nextPath ログイン後の戻り先（safeNextPath で検証済みのもの）。なければ施策一覧 */
export function useLogin(nextPath: string | null) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = async (data: LoginFormData) => {
    try {
      setIsLoading(true);
      setError(null);

      await signIn(data.email, data.password);
      router.push((nextPath ?? routes.bills()) as Route);
    } catch (err) {
      setError(getErrorMessage(err, "予期しないエラーが発生しました。"));
    } finally {
      setIsLoading(false);
    }
  };

  return {
    login,
    isLoading,
    error,
    clearError: () => setError(null),
  };
}
