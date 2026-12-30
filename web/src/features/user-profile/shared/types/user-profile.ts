/** 回答者の属性。未回答の項目は null */
export interface UserProfile {
  ageGroup: string | null;
  gender: string | null;
  area: string | null;
  /** このサービス以外で市に意見を届けたことがあるか */
  hasPriorSubmission: boolean | null;
}

/** STEP 2 の入力値（選択肢の value）。未選択は空文字 */
export interface UserProfileFormValues {
  ageGroup: string;
  gender: string;
  area: string;
  priorSubmission: string;
}
