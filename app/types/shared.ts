export type UserType = {
  id: string
  email: string
  lastReviewRequestedAt: string
  isManualSubscription?: boolean
  isScanningInstructionsShown?: boolean
  isOnboardingCompleted?: boolean
}

export interface RevenueUserType {
  cookies: number
  items: string[]
  pro: boolean
}
