export enum EmailCampaignType {
    NEW_USER_ONBOARDING = 'NEW_USER_ONBOARDING',
    RE_ENGAGEMENT = 'RE_ENGAGEMENT',
}

export enum EmailTemplateType {
    // NEW USER ONBOARDING (Campaign #1)
    WELCOME = 'WELCOME', // Day 0
    FIRST_DAY_FOLLOWUP = 'FIRST_DAY_FOLLOWUP', // Day 1
    VALUE_AND_TIPS = 'VALUE_AND_TIPS', // Day 3
    PROGRESS_CHECK = 'PROGRESS_CHECK', // Day 5
    WEEKLY_SUMMARY = 'WEEKLY_SUMMARY', // Day 7

    // RE-ENGAGEMENT (Campaign #2)
    GENTLE_REMINDER = 'GENTLE_REMINDER', // Day 14
    GOAL_FOCUSED_MOTIVATION = 'GOAL_FOCUSED_MOTIVATION', // Day 21
    LAST_PERSONAL_TOUCH = 'LAST_PERSONAL_TOUCH', // Day 30
}

export interface EmailSendData {
    to: string;
    userGoal: string; // LOSE_WEIGHT, GAIN_WEIGHT, MAINTAIN_WEIGHT
    emailType: EmailTemplateType;
    userId?: string; // For analytics tracking
}

export interface LastEmailsSentAt {
    welcome?: Date;
    firstDayFollowup?: Date;
    valueAndTips?: Date;
    progressCheck?: Date;
    weeklySummary?: Date;
    gentleReminder?: Date;
    goalFocusedMotivation?: Date;
    lastPersonalTouch?: Date;
}
