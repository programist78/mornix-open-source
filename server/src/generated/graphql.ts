import { GraphQLResolveInfo, GraphQLScalarType, GraphQLScalarTypeConfig } from 'graphql';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  Date: { input: any; output: any; }
  DateTime: { input: any; output: any; }
};

export type Alarm = {
  createdAt: Scalars['Date']['output'];
  enabled: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  missionSettings?: Maybe<MissionSettings>;
  nextTriggerAtUtc?: Maybe<Scalars['Date']['output']>;
  selectedMissionIds: Array<Scalars['String']['output']>;
  sound: AlarmSound;
  targetWakeTimeHours: Scalars['Int']['output'];
  targetWakeTimeMinutes: Scalars['Int']['output'];
  timezone: Scalars['String']['output'];
  type: AlarmType;
  updatedAt: Scalars['Date']['output'];
  userId: Scalars['ID']['output'];
  wakeDays: Array<WakeDay>;
};

export type AlarmInsights = {
  avgResponseSeconds: Scalars['Float']['output'];
  avgWakeTimeMinutes: Scalars['Float']['output'];
  consistencyScore: Scalars['Int']['output'];
  favoringSound: Scalars['String']['output'];
  favoriteMission: Scalars['String']['output'];
};

export enum AlarmSound {
  Classic = 'CLASSIC',
  EmergencySiren = 'EMERGENCY_SIREN',
  GetUp = 'GET_UP',
  HappyWake = 'HAPPY_WAKE',
  MissionStart = 'MISSION_START',
  SoftMorning = 'SOFT_MORNING'
}

export enum AlarmType {
  OneTime = 'ONE_TIME',
  Scheduled = 'SCHEDULED'
}

export enum AuthMethod {
  Apple = 'APPLE',
  Google = 'GOOGLE'
}

export type AuthResponse = {
  isOnboardingCompleted: Scalars['Boolean']['output'];
  token?: Maybe<Scalars['String']['output']>;
  user?: Maybe<UserDto>;
};

export type AuthThrowThirdPartyInput = {
  appleIdToken?: InputMaybe<Scalars['String']['input']>;
  authMethod: AuthMethod;
  googleIdToken?: InputMaybe<Scalars['String']['input']>;
};

export type ChangeAlarmInput = {
  enabled?: InputMaybe<Scalars['Boolean']['input']>;
  id: Scalars['ID']['input'];
  missionSettings?: InputMaybe<MissionSettingsInput>;
  nextTriggerAtUtc?: InputMaybe<Scalars['Date']['input']>;
  selectedMissionIds?: InputMaybe<Array<Scalars['String']['input']>>;
  sound?: InputMaybe<AlarmSound>;
  targetWakeTimeHours?: InputMaybe<Scalars['Int']['input']>;
  targetWakeTimeMinutes?: InputMaybe<Scalars['Int']['input']>;
  timezone?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<AlarmType>;
  wakeDays?: InputMaybe<Array<WakeDay>>;
};

export type ChangeNotificationInput = {
  expirationTime?: InputMaybe<Scalars['Date']['input']>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  lastRequestedAt?: InputMaybe<Scalars['Date']['input']>;
  token?: InputMaybe<Scalars['String']['input']>;
};

export type ChangeUserInfoInput = {
  ageRange?: InputMaybe<Scalars['String']['input']>;
  alarmCount?: InputMaybe<Scalars['String']['input']>;
  backToSleepFrequency?: InputMaybe<Scalars['String']['input']>;
  bedBlocker?: InputMaybe<Scalars['String']['input']>;
  firstThought?: InputMaybe<Scalars['String']['input']>;
  firstWaykTime?: InputMaybe<Scalars['String']['input']>;
  fullyAwakeDelay?: InputMaybe<Scalars['String']['input']>;
  idealWakeTime?: InputMaybe<Scalars['String']['input']>;
  identity?: InputMaybe<Identity>;
  missionSoundMode?: InputMaybe<Scalars['Boolean']['input']>;
  morningPerson?: InputMaybe<Scalars['String']['input']>;
  nightAlarmFeeling?: InputMaybe<Scalars['String']['input']>;
  oneAlarmWakeConfidence?: InputMaybe<Scalars['String']['input']>;
  referralSource?: InputMaybe<Scalars['String']['input']>;
  savedHoursPerMonth?: InputMaybe<Scalars['String']['input']>;
  savedMinutesPerMorning?: InputMaybe<Scalars['String']['input']>;
  selectedMissionId?: InputMaybe<Scalars['String']['input']>;
  selectedMissionTitle?: InputMaybe<Scalars['String']['input']>;
  targetWakeTimeHours?: InputMaybe<Scalars['Int']['input']>;
  targetWakeTimeMinutes?: InputMaybe<Scalars['Int']['input']>;
  timezone?: InputMaybe<Scalars['String']['input']>;
  usualWakeTime?: InputMaybe<Scalars['String']['input']>;
  wakeDays?: InputMaybe<Array<WakeDay>>;
  wakeFeeling?: InputMaybe<Scalars['String']['input']>;
};

export type ChangeUserInput = {
  authMethod?: InputMaybe<AuthMethod>;
  isScanningInstructionsShown?: InputMaybe<Scalars['Boolean']['input']>;
  lastReviewRequestedAt?: InputMaybe<Scalars['Date']['input']>;
};

export type CheckRefferalCodeInput = {
  referralCode: Scalars['String']['input'];
};

export type CreateAlarmInput = {
  enabled: Scalars['Boolean']['input'];
  missionSettings?: InputMaybe<MissionSettingsInput>;
  nextTriggerAtUtc?: InputMaybe<Scalars['Date']['input']>;
  selectedMissionIds: Array<Scalars['String']['input']>;
  sound?: InputMaybe<AlarmSound>;
  targetWakeTimeHours: Scalars['Int']['input'];
  targetWakeTimeMinutes: Scalars['Int']['input'];
  timezone: Scalars['String']['input'];
  type?: InputMaybe<AlarmType>;
  wakeDays: Array<WakeDay>;
};

export type CreateOneAlarmStatisticInput = {
  createdAt?: InputMaybe<Scalars['Date']['input']>;
  mission: Scalars['String']['input'];
  responseSeconds: Scalars['Float']['input'];
  sound: Scalars['String']['input'];
  wakeTimeMinutes: Scalars['Float']['input'];
};

export type DailyLimitations = {
  id: Scalars['ID']['output'];
  usedChatMessage: Scalars['Int']['output'];
  usedFixScanner: Scalars['Int']['output'];
  usedScanner: Scalars['Int']['output'];
  usedUploadImage: Scalars['Int']['output'];
  userId: Scalars['ID']['output'];
};

export enum Environment {
  Production = 'PRODUCTION',
  Sandbox = 'SANDBOX'
}

export type GetWakeReceiptInput = {
  day: Scalars['Int']['input'];
};

export enum Identity {
  Men = 'MEN',
  Other = 'OTHER',
  Women = 'WOMEN'
}

export type MarkAsReferredInput = {
  referralCode: Scalars['String']['input'];
};

export enum MathMissionDifficulty {
  Easy = 'EASY',
  Hard = 'HARD',
  Hell = 'HELL',
  Medium = 'MEDIUM',
  VeryEasy = 'VERY_EASY'
}

export type MathMissionSettings = {
  difficulty: MathMissionDifficulty;
  problemCount: Scalars['Int']['output'];
};

export type MathMissionSettingsInput = {
  difficulty: MathMissionDifficulty;
  problemCount: Scalars['Int']['input'];
};

export type MissionSettings = {
  math?: Maybe<MathMissionSettings>;
  objectHunt?: Maybe<ObjectHuntMissionSettings>;
  pushUps?: Maybe<PushUpsMissionSettings>;
  routine?: Maybe<RoutineMissionSettings>;
  stretch?: Maybe<StretchMissionSettings>;
  wakeTheSun?: Maybe<WakeTheSunMissionSettings>;
};

export type MissionSettingsForRoutine = {
  math?: Maybe<MathMissionSettings>;
  objectHunt?: Maybe<ObjectHuntMissionSettings>;
  pushUps?: Maybe<PushUpsMissionSettings>;
  stretch?: Maybe<StretchMissionSettings>;
  wakeTheSun?: Maybe<WakeTheSunMissionSettings>;
};

export type MissionSettingsForRoutineInput = {
  math?: InputMaybe<MathMissionSettingsInput>;
  objectHunt?: InputMaybe<ObjectHuntMissionSettingsInput>;
  pushUps?: InputMaybe<PushUpsMissionSettingsInput>;
  stretch?: InputMaybe<StretchMissionSettingsInput>;
  wakeTheSun?: InputMaybe<WakeTheSunMissionSettingsInput>;
};

export type MissionSettingsInput = {
  math?: InputMaybe<MathMissionSettingsInput>;
  objectHunt?: InputMaybe<ObjectHuntMissionSettingsInput>;
  pushUps?: InputMaybe<PushUpsMissionSettingsInput>;
  routine?: InputMaybe<RoutineMissionSettingsInput>;
  stretch?: InputMaybe<StretchMissionSettingsInput>;
  wakeTheSun?: InputMaybe<WakeTheSunMissionSettingsInput>;
};

export type Mutation = {
  authThrowThirdParty: AuthResponse;
  changeAlarm: Alarm;
  changeNotification: Scalars['Boolean']['output'];
  changeUser: Scalars['Boolean']['output'];
  changeUserInfo: Scalars['Boolean']['output'];
  createAlarm: Alarm;
  createOneAlarmStatistic: OneAlarmStatistic;
  deleteAccount: Scalars['Boolean']['output'];
  deleteAlarm: Scalars['Boolean']['output'];
  dismissAlarm: Alarm;
  markAsReferred: Scalars['Boolean']['output'];
  markReferredAsPaid: Scalars['Boolean']['output'];
  saveUserInfo: Scalars['Boolean']['output'];
  sendFeedback: Scalars['Boolean']['output'];
  sendFeedbackImprovements: Scalars['Boolean']['output'];
};


export type MutationAuthThrowThirdPartyArgs = {
  input: AuthThrowThirdPartyInput;
};


export type MutationChangeAlarmArgs = {
  input: ChangeAlarmInput;
};


export type MutationChangeNotificationArgs = {
  input: ChangeNotificationInput;
};


export type MutationChangeUserArgs = {
  input: ChangeUserInput;
};


export type MutationChangeUserInfoArgs = {
  input: ChangeUserInfoInput;
};


export type MutationCreateAlarmArgs = {
  input: CreateAlarmInput;
};


export type MutationCreateOneAlarmStatisticArgs = {
  input: CreateOneAlarmStatisticInput;
};


export type MutationDeleteAlarmArgs = {
  id: Scalars['ID']['input'];
};


export type MutationDismissAlarmArgs = {
  id: Scalars['ID']['input'];
};


export type MutationMarkAsReferredArgs = {
  input: MarkAsReferredInput;
};


export type MutationSaveUserInfoArgs = {
  input: SaveUserInfoInput;
};


export type MutationSendFeedbackArgs = {
  input: SendFeedbackInput;
};


export type MutationSendFeedbackImprovementsArgs = {
  input: SendFeedbackImprovementsInput;
};

export type Notification = {
  expirationTime?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isActive: Scalars['Boolean']['output'];
  lastRequestedAt?: Maybe<Scalars['Date']['output']>;
  token?: Maybe<Scalars['String']['output']>;
  userId: Scalars['ID']['output'];
};

export enum NotificationType {
  Example = 'EXAMPLE'
}

export type ObjectHuntMissionSettings = {
  selectedObjectIds: Array<Scalars['String']['output']>;
};

export type ObjectHuntMissionSettingsInput = {
  selectedObjectIds: Array<Scalars['String']['input']>;
};

export type OneAlarmStatistic = {
  createdAt: Scalars['Date']['output'];
  id: Scalars['ID']['output'];
  mission: Scalars['String']['output'];
  responseSeconds: Scalars['Float']['output'];
  sound: Scalars['String']['output'];
  userId: Scalars['ID']['output'];
  wakeTimeMinutes: Scalars['Float']['output'];
};

export enum PeriodType {
  Intro = 'INTRO',
  Normal = 'NORMAL',
  Prepaid = 'PREPAID',
  Promotional = 'PROMOTIONAL',
  Trial = 'TRIAL'
}

export type PushUpsMissionSettings = {
  pushUpCount: Scalars['Int']['output'];
};

export type PushUpsMissionSettingsInput = {
  pushUpCount: Scalars['Int']['input'];
};

export type Query = {
  checkRefferalCode: Scalars['Boolean']['output'];
  getAlarmInsights?: Maybe<AlarmInsights>;
  getAlarms?: Maybe<Array<Alarm>>;
  getNotification?: Maybe<Notification>;
  getOneAlarm: Alarm;
  getOneAlarmStatistic?: Maybe<OneAlarmStatistic>;
  getReferralProgram: ReferralProgram;
  getUserByToken: AuthResponse;
  getUserInfo: UserInfo;
  getWakeReceipt: WakeReceipt;
  test: Scalars['String']['output'];
};


export type QueryCheckRefferalCodeArgs = {
  input: CheckRefferalCodeInput;
};


export type QueryGetOneAlarmArgs = {
  id: Scalars['ID']['input'];
};


export type QueryGetOneAlarmStatisticArgs = {
  createdAt: Scalars['Date']['input'];
  timezone: Scalars['String']['input'];
};


export type QueryGetWakeReceiptArgs = {
  input: GetWakeReceiptInput;
};


export type QueryTestArgs = {
  number: Scalars['Int']['input'];
};

export type ReferralProgram = {
  earnedAmount: Scalars['Float']['output'];
  id: Scalars['ID']['output'];
  paidUserIds: Array<Scalars['ID']['output']>;
  referralCode: Scalars['String']['output'];
  referredUserIds: Array<Scalars['ID']['output']>;
  userId: Scalars['ID']['output'];
  withdrawalLink?: Maybe<Scalars['String']['output']>;
  withdrawnAmount: Scalars['Float']['output'];
};

export type Review = {
  addedAt?: Maybe<Scalars['Date']['output']>;
  feedback?: Maybe<Scalars['String']['output']>;
  stars?: Maybe<Scalars['Int']['output']>;
};

export type ReviewInput = {
  feedback?: InputMaybe<Scalars['String']['input']>;
  stars: Scalars['Int']['input'];
};

export type RoutineMissionSettings = {
  missionSettings?: Maybe<MissionSettingsForRoutine>;
  selectedMissionIds: Array<Scalars['String']['output']>;
};

export type RoutineMissionSettingsInput = {
  missionSettings?: InputMaybe<MissionSettingsForRoutineInput>;
  selectedMissionIds: Array<Scalars['String']['input']>;
};

export type SaveUserInfoInput = {
  ageRange: Scalars['String']['input'];
  alarmCount: Scalars['String']['input'];
  backToSleepFrequency: Scalars['String']['input'];
  bedBlocker: Scalars['String']['input'];
  firstThought: Scalars['String']['input'];
  firstWaykTime: Scalars['String']['input'];
  fullyAwakeDelay: Scalars['String']['input'];
  idealWakeTime: Scalars['String']['input'];
  identity: Identity;
  missionSoundMode: Scalars['Boolean']['input'];
  morningPerson: Scalars['String']['input'];
  nightAlarmFeeling: Scalars['String']['input'];
  oneAlarmWakeConfidence: Scalars['String']['input'];
  referralSource: Scalars['String']['input'];
  savedHoursPerMonth: Scalars['String']['input'];
  savedMinutesPerMorning: Scalars['String']['input'];
  selectedMissionId: Scalars['String']['input'];
  selectedMissionTitle: Scalars['String']['input'];
  targetWakeTimeHours: Scalars['Int']['input'];
  targetWakeTimeMinutes: Scalars['Int']['input'];
  timezone: Scalars['String']['input'];
  usualWakeTime: Scalars['String']['input'];
  wakeDays: Array<WakeDay>;
  wakeFeeling: Scalars['String']['input'];
};

export type SendFeedbackImprovementsInput = {
  feedback: Scalars['String']['input'];
};

export type SendFeedbackInput = {
  feedback: Scalars['String']['input'];
  stars: Scalars['Int']['input'];
};

export enum Store {
  Amazon = 'AMAZON',
  AppStore = 'APP_STORE',
  MacAppStore = 'MAC_APP_STORE',
  Paddle = 'PADDLE',
  PlayStore = 'PLAY_STORE',
  Promotional = 'PROMOTIONAL',
  RcBilling = 'RC_BILLING',
  Roku = 'ROKU',
  Stripe = 'STRIPE',
  TestStore = 'TEST_STORE'
}

export type StretchMissionSettings = {
  stretchDurationMn: Scalars['Int']['output'];
};

export type StretchMissionSettingsInput = {
  stretchDurationMn: Scalars['Int']['input'];
};

export type Subscription = {
  appUserId: Scalars['String']['output'];
  countryCode?: Maybe<Scalars['String']['output']>;
  currency?: Maybe<Scalars['String']['output']>;
  entitlementId?: Maybe<Scalars['String']['output']>;
  entitlementIds?: Maybe<Array<Scalars['String']['output']>>;
  environment: Environment;
  eventId: Scalars['String']['output'];
  eventTimestamp: Scalars['DateTime']['output'];
  eventType: SubscriptionEventType;
  expirationAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  isActive?: Maybe<Scalars['Boolean']['output']>;
  isFamilyShare?: Maybe<Scalars['Boolean']['output']>;
  offerCode?: Maybe<Scalars['String']['output']>;
  originalAppUserId?: Maybe<Scalars['String']['output']>;
  originalTransactionId?: Maybe<Scalars['String']['output']>;
  periodType: PeriodType;
  presentedOfferingId?: Maybe<Scalars['String']['output']>;
  price?: Maybe<Scalars['Float']['output']>;
  productId: Scalars['String']['output'];
  purchasedAt: Scalars['DateTime']['output'];
  store: Store;
  transactionId?: Maybe<Scalars['String']['output']>;
};

export enum SubscriptionEventType {
  BillingIssue = 'BILLING_ISSUE',
  Cancellation = 'CANCELLATION',
  ExperimentEnrollment = 'EXPERIMENT_ENROLLMENT',
  Expiration = 'EXPIRATION',
  InitialPurchase = 'INITIAL_PURCHASE',
  InvoiceIssuance = 'INVOICE_ISSUANCE',
  NonRenewingPurchase = 'NON_RENEWING_PURCHASE',
  ProductChange = 'PRODUCT_CHANGE',
  RefundReversed = 'REFUND_REVERSED',
  Renewal = 'RENEWAL',
  SubscriberAlias = 'SUBSCRIBER_ALIAS',
  SubscriptionExtended = 'SUBSCRIPTION_EXTENDED',
  SubscriptionPaused = 'SUBSCRIPTION_PAUSED',
  TemporaryEntitlementGrant = 'TEMPORARY_ENTITLEMENT_GRANT',
  Test = 'TEST',
  Transfer = 'TRANSFER',
  Uncancellation = 'UNCANCELLATION',
  VirtualCurrencyTransaction = 'VIRTUAL_CURRENCY_TRANSACTION'
}

export type User = {
  authMethod: AuthMethod;
  email?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  isManualSubscription?: Maybe<Scalars['Boolean']['output']>;
  lastReviewRequestedAt: Scalars['Date']['output'];
  role: UserRole;
};

export type UserDto = {
  email?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  isManualSubscription?: Maybe<Scalars['Boolean']['output']>;
  lastReviewRequestedAt: Scalars['Date']['output'];
};

export type UserInfo = {
  ageRange: Scalars['String']['output'];
  alarmCount: Scalars['String']['output'];
  backToSleepFrequency: Scalars['String']['output'];
  bedBlocker: Scalars['String']['output'];
  firstThought: Scalars['String']['output'];
  firstWaykTime: Scalars['String']['output'];
  fullyAwakeDelay: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  idealWakeTime: Scalars['String']['output'];
  identity: Identity;
  missionSoundMode: Scalars['Boolean']['output'];
  morningPerson: Scalars['String']['output'];
  nightAlarmFeeling: Scalars['String']['output'];
  oneAlarmWakeConfidence: Scalars['String']['output'];
  referralSource: Scalars['String']['output'];
  savedHoursPerMonth: Scalars['Int']['output'];
  savedMinutesPerMorning: Scalars['Int']['output'];
  selectedMissionId: Scalars['String']['output'];
  selectedMissionTitle: Scalars['String']['output'];
  targetWakeTimeHours: Scalars['Int']['output'];
  targetWakeTimeMinutes: Scalars['Int']['output'];
  timezone: Scalars['String']['output'];
  userId: Scalars['ID']['output'];
  usualWakeTime: Scalars['String']['output'];
  wakeDays: Array<WakeDay>;
  wakeFeeling: Scalars['String']['output'];
};

export enum UserRole {
  Admin = 'ADMIN',
  User = 'USER'
}

export enum WakeDay {
  Friday = 'FRIDAY',
  Monday = 'MONDAY',
  Saturday = 'SATURDAY',
  Sunday = 'SUNDAY',
  Thursday = 'THURSDAY',
  Tuesday = 'TUESDAY',
  Wednesday = 'WEDNESDAY'
}

export type WakeReceipt = {
  imageUrl: Scalars['String']['output'];
};

export enum WakeTheSunMissionDifficulty {
  Easy = 'EASY',
  Extreme = 'EXTREME',
  Hard = 'HARD',
  Hell = 'HELL',
  Medium = 'MEDIUM'
}

export type WakeTheSunMissionSettings = {
  difficulty: WakeTheSunMissionDifficulty;
  obstacleCount: Scalars['Int']['output'];
};

export type WakeTheSunMissionSettingsInput = {
  difficulty: WakeTheSunMissionDifficulty;
  obstacleCount: Scalars['Int']['input'];
};



export type ResolverTypeWrapper<T> = Promise<T> | T;


export type ResolverWithResolve<TResult, TParent, TContext, TArgs> = {
  resolve: ResolverFn<TResult, TParent, TContext, TArgs>;
};
export type Resolver<TResult, TParent = {}, TContext = {}, TArgs = {}> = ResolverFn<TResult, TParent, TContext, TArgs> | ResolverWithResolve<TResult, TParent, TContext, TArgs>;

export type ResolverFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => Promise<TResult> | TResult;

export type SubscriptionSubscribeFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => AsyncIterable<TResult> | Promise<AsyncIterable<TResult>>;

export type SubscriptionResolveFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

export interface SubscriptionSubscriberObject<TResult, TKey extends string, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<{ [key in TKey]: TResult }, TParent, TContext, TArgs>;
  resolve?: SubscriptionResolveFn<TResult, { [key in TKey]: TResult }, TContext, TArgs>;
}

export interface SubscriptionResolverObject<TResult, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<any, TParent, TContext, TArgs>;
  resolve: SubscriptionResolveFn<TResult, any, TContext, TArgs>;
}

export type SubscriptionObject<TResult, TKey extends string, TParent, TContext, TArgs> =
  | SubscriptionSubscriberObject<TResult, TKey, TParent, TContext, TArgs>
  | SubscriptionResolverObject<TResult, TParent, TContext, TArgs>;

export type SubscriptionResolver<TResult, TKey extends string, TParent = {}, TContext = {}, TArgs = {}> =
  | ((...args: any[]) => SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>)
  | SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>;

export type TypeResolveFn<TTypes, TParent = {}, TContext = {}> = (
  parent: TParent,
  context: TContext,
  info: GraphQLResolveInfo
) => Maybe<TTypes> | Promise<Maybe<TTypes>>;

export type IsTypeOfResolverFn<T = {}, TContext = {}> = (obj: T, context: TContext, info: GraphQLResolveInfo) => boolean | Promise<boolean>;

export type NextResolverFn<T> = () => Promise<T>;

export type DirectiveResolverFn<TResult = {}, TParent = {}, TContext = {}, TArgs = {}> = (
  next: NextResolverFn<TResult>,
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;



/** Mapping between all available schema types and the resolvers types */
export type ResolversTypes = {
  Alarm: ResolverTypeWrapper<Alarm>;
  AlarmInsights: ResolverTypeWrapper<AlarmInsights>;
  AlarmSound: AlarmSound;
  AlarmType: AlarmType;
  AuthMethod: AuthMethod;
  AuthResponse: ResolverTypeWrapper<AuthResponse>;
  AuthThrowThirdPartyInput: AuthThrowThirdPartyInput;
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  ChangeAlarmInput: ChangeAlarmInput;
  ChangeNotificationInput: ChangeNotificationInput;
  ChangeUserInfoInput: ChangeUserInfoInput;
  ChangeUserInput: ChangeUserInput;
  CheckRefferalCodeInput: CheckRefferalCodeInput;
  CreateAlarmInput: CreateAlarmInput;
  CreateOneAlarmStatisticInput: CreateOneAlarmStatisticInput;
  DailyLimitations: ResolverTypeWrapper<DailyLimitations>;
  Date: ResolverTypeWrapper<Scalars['Date']['output']>;
  DateTime: ResolverTypeWrapper<Scalars['DateTime']['output']>;
  Environment: Environment;
  Float: ResolverTypeWrapper<Scalars['Float']['output']>;
  GetWakeReceiptInput: GetWakeReceiptInput;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  Identity: Identity;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  MarkAsReferredInput: MarkAsReferredInput;
  MathMissionDifficulty: MathMissionDifficulty;
  MathMissionSettings: ResolverTypeWrapper<MathMissionSettings>;
  MathMissionSettingsInput: MathMissionSettingsInput;
  MissionSettings: ResolverTypeWrapper<MissionSettings>;
  MissionSettingsForRoutine: ResolverTypeWrapper<MissionSettingsForRoutine>;
  MissionSettingsForRoutineInput: MissionSettingsForRoutineInput;
  MissionSettingsInput: MissionSettingsInput;
  Mutation: ResolverTypeWrapper<{}>;
  Notification: ResolverTypeWrapper<Notification>;
  NotificationType: NotificationType;
  ObjectHuntMissionSettings: ResolverTypeWrapper<ObjectHuntMissionSettings>;
  ObjectHuntMissionSettingsInput: ObjectHuntMissionSettingsInput;
  OneAlarmStatistic: ResolverTypeWrapper<OneAlarmStatistic>;
  PeriodType: PeriodType;
  PushUpsMissionSettings: ResolverTypeWrapper<PushUpsMissionSettings>;
  PushUpsMissionSettingsInput: PushUpsMissionSettingsInput;
  Query: ResolverTypeWrapper<{}>;
  ReferralProgram: ResolverTypeWrapper<ReferralProgram>;
  Review: ResolverTypeWrapper<Review>;
  ReviewInput: ReviewInput;
  RoutineMissionSettings: ResolverTypeWrapper<RoutineMissionSettings>;
  RoutineMissionSettingsInput: RoutineMissionSettingsInput;
  SaveUserInfoInput: SaveUserInfoInput;
  SendFeedbackImprovementsInput: SendFeedbackImprovementsInput;
  SendFeedbackInput: SendFeedbackInput;
  Store: Store;
  StretchMissionSettings: ResolverTypeWrapper<StretchMissionSettings>;
  StretchMissionSettingsInput: StretchMissionSettingsInput;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  Subscription: ResolverTypeWrapper<{}>;
  SubscriptionEventType: SubscriptionEventType;
  User: ResolverTypeWrapper<User>;
  UserDTO: ResolverTypeWrapper<UserDto>;
  UserInfo: ResolverTypeWrapper<UserInfo>;
  UserRole: UserRole;
  WakeDay: WakeDay;
  WakeReceipt: ResolverTypeWrapper<WakeReceipt>;
  WakeTheSunMissionDifficulty: WakeTheSunMissionDifficulty;
  WakeTheSunMissionSettings: ResolverTypeWrapper<WakeTheSunMissionSettings>;
  WakeTheSunMissionSettingsInput: WakeTheSunMissionSettingsInput;
};

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = {
  Alarm: Alarm;
  AlarmInsights: AlarmInsights;
  AuthResponse: AuthResponse;
  AuthThrowThirdPartyInput: AuthThrowThirdPartyInput;
  Boolean: Scalars['Boolean']['output'];
  ChangeAlarmInput: ChangeAlarmInput;
  ChangeNotificationInput: ChangeNotificationInput;
  ChangeUserInfoInput: ChangeUserInfoInput;
  ChangeUserInput: ChangeUserInput;
  CheckRefferalCodeInput: CheckRefferalCodeInput;
  CreateAlarmInput: CreateAlarmInput;
  CreateOneAlarmStatisticInput: CreateOneAlarmStatisticInput;
  DailyLimitations: DailyLimitations;
  Date: Scalars['Date']['output'];
  DateTime: Scalars['DateTime']['output'];
  Float: Scalars['Float']['output'];
  GetWakeReceiptInput: GetWakeReceiptInput;
  ID: Scalars['ID']['output'];
  Int: Scalars['Int']['output'];
  MarkAsReferredInput: MarkAsReferredInput;
  MathMissionSettings: MathMissionSettings;
  MathMissionSettingsInput: MathMissionSettingsInput;
  MissionSettings: MissionSettings;
  MissionSettingsForRoutine: MissionSettingsForRoutine;
  MissionSettingsForRoutineInput: MissionSettingsForRoutineInput;
  MissionSettingsInput: MissionSettingsInput;
  Mutation: {};
  Notification: Notification;
  ObjectHuntMissionSettings: ObjectHuntMissionSettings;
  ObjectHuntMissionSettingsInput: ObjectHuntMissionSettingsInput;
  OneAlarmStatistic: OneAlarmStatistic;
  PushUpsMissionSettings: PushUpsMissionSettings;
  PushUpsMissionSettingsInput: PushUpsMissionSettingsInput;
  Query: {};
  ReferralProgram: ReferralProgram;
  Review: Review;
  ReviewInput: ReviewInput;
  RoutineMissionSettings: RoutineMissionSettings;
  RoutineMissionSettingsInput: RoutineMissionSettingsInput;
  SaveUserInfoInput: SaveUserInfoInput;
  SendFeedbackImprovementsInput: SendFeedbackImprovementsInput;
  SendFeedbackInput: SendFeedbackInput;
  StretchMissionSettings: StretchMissionSettings;
  StretchMissionSettingsInput: StretchMissionSettingsInput;
  String: Scalars['String']['output'];
  Subscription: {};
  User: User;
  UserDTO: UserDto;
  UserInfo: UserInfo;
  WakeReceipt: WakeReceipt;
  WakeTheSunMissionSettings: WakeTheSunMissionSettings;
  WakeTheSunMissionSettingsInput: WakeTheSunMissionSettingsInput;
};

export type ConstraintDirectiveArgs = {
  format?: Maybe<Scalars['String']['input']>;
  max?: Maybe<Scalars['Int']['input']>;
  maxLength?: Maybe<Scalars['Int']['input']>;
  min?: Maybe<Scalars['Int']['input']>;
  minLength?: Maybe<Scalars['Int']['input']>;
  pattern?: Maybe<Scalars['String']['input']>;
};

export type ConstraintDirectiveResolver<Result, Parent, ContextType = any, Args = ConstraintDirectiveArgs> = DirectiveResolverFn<Result, Parent, ContextType, Args>;

export type AlarmResolvers<ContextType = any, ParentType extends ResolversParentTypes['Alarm'] = ResolversParentTypes['Alarm']> = {
  createdAt?: Resolver<ResolversTypes['Date'], ParentType, ContextType>;
  enabled?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  missionSettings?: Resolver<Maybe<ResolversTypes['MissionSettings']>, ParentType, ContextType>;
  nextTriggerAtUtc?: Resolver<Maybe<ResolversTypes['Date']>, ParentType, ContextType>;
  selectedMissionIds?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  sound?: Resolver<ResolversTypes['AlarmSound'], ParentType, ContextType>;
  targetWakeTimeHours?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  targetWakeTimeMinutes?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  timezone?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  type?: Resolver<ResolversTypes['AlarmType'], ParentType, ContextType>;
  updatedAt?: Resolver<ResolversTypes['Date'], ParentType, ContextType>;
  userId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  wakeDays?: Resolver<Array<ResolversTypes['WakeDay']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type AlarmInsightsResolvers<ContextType = any, ParentType extends ResolversParentTypes['AlarmInsights'] = ResolversParentTypes['AlarmInsights']> = {
  avgResponseSeconds?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  avgWakeTimeMinutes?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  consistencyScore?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  favoringSound?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  favoriteMission?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type AuthResponseResolvers<ContextType = any, ParentType extends ResolversParentTypes['AuthResponse'] = ResolversParentTypes['AuthResponse']> = {
  isOnboardingCompleted?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  token?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  user?: Resolver<Maybe<ResolversTypes['UserDTO']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type DailyLimitationsResolvers<ContextType = any, ParentType extends ResolversParentTypes['DailyLimitations'] = ResolversParentTypes['DailyLimitations']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  usedChatMessage?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  usedFixScanner?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  usedScanner?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  usedUploadImage?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  userId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export interface DateScalarConfig extends GraphQLScalarTypeConfig<ResolversTypes['Date'], any> {
  name: 'Date';
}

export interface DateTimeScalarConfig extends GraphQLScalarTypeConfig<ResolversTypes['DateTime'], any> {
  name: 'DateTime';
}

export type MathMissionSettingsResolvers<ContextType = any, ParentType extends ResolversParentTypes['MathMissionSettings'] = ResolversParentTypes['MathMissionSettings']> = {
  difficulty?: Resolver<ResolversTypes['MathMissionDifficulty'], ParentType, ContextType>;
  problemCount?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type MissionSettingsResolvers<ContextType = any, ParentType extends ResolversParentTypes['MissionSettings'] = ResolversParentTypes['MissionSettings']> = {
  math?: Resolver<Maybe<ResolversTypes['MathMissionSettings']>, ParentType, ContextType>;
  objectHunt?: Resolver<Maybe<ResolversTypes['ObjectHuntMissionSettings']>, ParentType, ContextType>;
  pushUps?: Resolver<Maybe<ResolversTypes['PushUpsMissionSettings']>, ParentType, ContextType>;
  routine?: Resolver<Maybe<ResolversTypes['RoutineMissionSettings']>, ParentType, ContextType>;
  stretch?: Resolver<Maybe<ResolversTypes['StretchMissionSettings']>, ParentType, ContextType>;
  wakeTheSun?: Resolver<Maybe<ResolversTypes['WakeTheSunMissionSettings']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type MissionSettingsForRoutineResolvers<ContextType = any, ParentType extends ResolversParentTypes['MissionSettingsForRoutine'] = ResolversParentTypes['MissionSettingsForRoutine']> = {
  math?: Resolver<Maybe<ResolversTypes['MathMissionSettings']>, ParentType, ContextType>;
  objectHunt?: Resolver<Maybe<ResolversTypes['ObjectHuntMissionSettings']>, ParentType, ContextType>;
  pushUps?: Resolver<Maybe<ResolversTypes['PushUpsMissionSettings']>, ParentType, ContextType>;
  stretch?: Resolver<Maybe<ResolversTypes['StretchMissionSettings']>, ParentType, ContextType>;
  wakeTheSun?: Resolver<Maybe<ResolversTypes['WakeTheSunMissionSettings']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type MutationResolvers<ContextType = any, ParentType extends ResolversParentTypes['Mutation'] = ResolversParentTypes['Mutation']> = {
  authThrowThirdParty?: Resolver<ResolversTypes['AuthResponse'], ParentType, ContextType, RequireFields<MutationAuthThrowThirdPartyArgs, 'input'>>;
  changeAlarm?: Resolver<ResolversTypes['Alarm'], ParentType, ContextType, RequireFields<MutationChangeAlarmArgs, 'input'>>;
  changeNotification?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationChangeNotificationArgs, 'input'>>;
  changeUser?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationChangeUserArgs, 'input'>>;
  changeUserInfo?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationChangeUserInfoArgs, 'input'>>;
  createAlarm?: Resolver<ResolversTypes['Alarm'], ParentType, ContextType, RequireFields<MutationCreateAlarmArgs, 'input'>>;
  createOneAlarmStatistic?: Resolver<ResolversTypes['OneAlarmStatistic'], ParentType, ContextType, RequireFields<MutationCreateOneAlarmStatisticArgs, 'input'>>;
  deleteAccount?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  deleteAlarm?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationDeleteAlarmArgs, 'id'>>;
  dismissAlarm?: Resolver<ResolversTypes['Alarm'], ParentType, ContextType, RequireFields<MutationDismissAlarmArgs, 'id'>>;
  markAsReferred?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationMarkAsReferredArgs, 'input'>>;
  markReferredAsPaid?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  saveUserInfo?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationSaveUserInfoArgs, 'input'>>;
  sendFeedback?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationSendFeedbackArgs, 'input'>>;
  sendFeedbackImprovements?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationSendFeedbackImprovementsArgs, 'input'>>;
};

export type NotificationResolvers<ContextType = any, ParentType extends ResolversParentTypes['Notification'] = ResolversParentTypes['Notification']> = {
  expirationTime?: Resolver<Maybe<ResolversTypes['Date']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  isActive?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  lastRequestedAt?: Resolver<Maybe<ResolversTypes['Date']>, ParentType, ContextType>;
  token?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  userId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type ObjectHuntMissionSettingsResolvers<ContextType = any, ParentType extends ResolversParentTypes['ObjectHuntMissionSettings'] = ResolversParentTypes['ObjectHuntMissionSettings']> = {
  selectedObjectIds?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type OneAlarmStatisticResolvers<ContextType = any, ParentType extends ResolversParentTypes['OneAlarmStatistic'] = ResolversParentTypes['OneAlarmStatistic']> = {
  createdAt?: Resolver<ResolversTypes['Date'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  mission?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  responseSeconds?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  sound?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  userId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  wakeTimeMinutes?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type PushUpsMissionSettingsResolvers<ContextType = any, ParentType extends ResolversParentTypes['PushUpsMissionSettings'] = ResolversParentTypes['PushUpsMissionSettings']> = {
  pushUpCount?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type QueryResolvers<ContextType = any, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = {
  checkRefferalCode?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<QueryCheckRefferalCodeArgs, 'input'>>;
  getAlarmInsights?: Resolver<Maybe<ResolversTypes['AlarmInsights']>, ParentType, ContextType>;
  getAlarms?: Resolver<Maybe<Array<ResolversTypes['Alarm']>>, ParentType, ContextType>;
  getNotification?: Resolver<Maybe<ResolversTypes['Notification']>, ParentType, ContextType>;
  getOneAlarm?: Resolver<ResolversTypes['Alarm'], ParentType, ContextType, RequireFields<QueryGetOneAlarmArgs, 'id'>>;
  getOneAlarmStatistic?: Resolver<Maybe<ResolversTypes['OneAlarmStatistic']>, ParentType, ContextType, RequireFields<QueryGetOneAlarmStatisticArgs, 'createdAt' | 'timezone'>>;
  getReferralProgram?: Resolver<ResolversTypes['ReferralProgram'], ParentType, ContextType>;
  getUserByToken?: Resolver<ResolversTypes['AuthResponse'], ParentType, ContextType>;
  getUserInfo?: Resolver<ResolversTypes['UserInfo'], ParentType, ContextType>;
  getWakeReceipt?: Resolver<ResolversTypes['WakeReceipt'], ParentType, ContextType, RequireFields<QueryGetWakeReceiptArgs, 'input'>>;
  test?: Resolver<ResolversTypes['String'], ParentType, ContextType, RequireFields<QueryTestArgs, 'number'>>;
};

export type ReferralProgramResolvers<ContextType = any, ParentType extends ResolversParentTypes['ReferralProgram'] = ResolversParentTypes['ReferralProgram']> = {
  earnedAmount?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  paidUserIds?: Resolver<Array<ResolversTypes['ID']>, ParentType, ContextType>;
  referralCode?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  referredUserIds?: Resolver<Array<ResolversTypes['ID']>, ParentType, ContextType>;
  userId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  withdrawalLink?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  withdrawnAmount?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type ReviewResolvers<ContextType = any, ParentType extends ResolversParentTypes['Review'] = ResolversParentTypes['Review']> = {
  addedAt?: Resolver<Maybe<ResolversTypes['Date']>, ParentType, ContextType>;
  feedback?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  stars?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type RoutineMissionSettingsResolvers<ContextType = any, ParentType extends ResolversParentTypes['RoutineMissionSettings'] = ResolversParentTypes['RoutineMissionSettings']> = {
  missionSettings?: Resolver<Maybe<ResolversTypes['MissionSettingsForRoutine']>, ParentType, ContextType>;
  selectedMissionIds?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type StretchMissionSettingsResolvers<ContextType = any, ParentType extends ResolversParentTypes['StretchMissionSettings'] = ResolversParentTypes['StretchMissionSettings']> = {
  stretchDurationMn?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type SubscriptionResolvers<ContextType = any, ParentType extends ResolversParentTypes['Subscription'] = ResolversParentTypes['Subscription']> = {
  appUserId?: SubscriptionResolver<ResolversTypes['String'], "appUserId", ParentType, ContextType>;
  countryCode?: SubscriptionResolver<Maybe<ResolversTypes['String']>, "countryCode", ParentType, ContextType>;
  currency?: SubscriptionResolver<Maybe<ResolversTypes['String']>, "currency", ParentType, ContextType>;
  entitlementId?: SubscriptionResolver<Maybe<ResolversTypes['String']>, "entitlementId", ParentType, ContextType>;
  entitlementIds?: SubscriptionResolver<Maybe<Array<ResolversTypes['String']>>, "entitlementIds", ParentType, ContextType>;
  environment?: SubscriptionResolver<ResolversTypes['Environment'], "environment", ParentType, ContextType>;
  eventId?: SubscriptionResolver<ResolversTypes['String'], "eventId", ParentType, ContextType>;
  eventTimestamp?: SubscriptionResolver<ResolversTypes['DateTime'], "eventTimestamp", ParentType, ContextType>;
  eventType?: SubscriptionResolver<ResolversTypes['SubscriptionEventType'], "eventType", ParentType, ContextType>;
  expirationAt?: SubscriptionResolver<Maybe<ResolversTypes['DateTime']>, "expirationAt", ParentType, ContextType>;
  id?: SubscriptionResolver<ResolversTypes['ID'], "id", ParentType, ContextType>;
  isActive?: SubscriptionResolver<Maybe<ResolversTypes['Boolean']>, "isActive", ParentType, ContextType>;
  isFamilyShare?: SubscriptionResolver<Maybe<ResolversTypes['Boolean']>, "isFamilyShare", ParentType, ContextType>;
  offerCode?: SubscriptionResolver<Maybe<ResolversTypes['String']>, "offerCode", ParentType, ContextType>;
  originalAppUserId?: SubscriptionResolver<Maybe<ResolversTypes['String']>, "originalAppUserId", ParentType, ContextType>;
  originalTransactionId?: SubscriptionResolver<Maybe<ResolversTypes['String']>, "originalTransactionId", ParentType, ContextType>;
  periodType?: SubscriptionResolver<ResolversTypes['PeriodType'], "periodType", ParentType, ContextType>;
  presentedOfferingId?: SubscriptionResolver<Maybe<ResolversTypes['String']>, "presentedOfferingId", ParentType, ContextType>;
  price?: SubscriptionResolver<Maybe<ResolversTypes['Float']>, "price", ParentType, ContextType>;
  productId?: SubscriptionResolver<ResolversTypes['String'], "productId", ParentType, ContextType>;
  purchasedAt?: SubscriptionResolver<ResolversTypes['DateTime'], "purchasedAt", ParentType, ContextType>;
  store?: SubscriptionResolver<ResolversTypes['Store'], "store", ParentType, ContextType>;
  transactionId?: SubscriptionResolver<Maybe<ResolversTypes['String']>, "transactionId", ParentType, ContextType>;
};

export type UserResolvers<ContextType = any, ParentType extends ResolversParentTypes['User'] = ResolversParentTypes['User']> = {
  authMethod?: Resolver<ResolversTypes['AuthMethod'], ParentType, ContextType>;
  email?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  isManualSubscription?: Resolver<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType>;
  lastReviewRequestedAt?: Resolver<ResolversTypes['Date'], ParentType, ContextType>;
  role?: Resolver<ResolversTypes['UserRole'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type UserDtoResolvers<ContextType = any, ParentType extends ResolversParentTypes['UserDTO'] = ResolversParentTypes['UserDTO']> = {
  email?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  isManualSubscription?: Resolver<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType>;
  lastReviewRequestedAt?: Resolver<ResolversTypes['Date'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type UserInfoResolvers<ContextType = any, ParentType extends ResolversParentTypes['UserInfo'] = ResolversParentTypes['UserInfo']> = {
  ageRange?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  alarmCount?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  backToSleepFrequency?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  bedBlocker?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  firstThought?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  firstWaykTime?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  fullyAwakeDelay?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  idealWakeTime?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  identity?: Resolver<ResolversTypes['Identity'], ParentType, ContextType>;
  missionSoundMode?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  morningPerson?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  nightAlarmFeeling?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  oneAlarmWakeConfidence?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  referralSource?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  savedHoursPerMonth?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  savedMinutesPerMorning?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  selectedMissionId?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  selectedMissionTitle?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  targetWakeTimeHours?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  targetWakeTimeMinutes?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  timezone?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  userId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  usualWakeTime?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wakeDays?: Resolver<Array<ResolversTypes['WakeDay']>, ParentType, ContextType>;
  wakeFeeling?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type WakeReceiptResolvers<ContextType = any, ParentType extends ResolversParentTypes['WakeReceipt'] = ResolversParentTypes['WakeReceipt']> = {
  imageUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type WakeTheSunMissionSettingsResolvers<ContextType = any, ParentType extends ResolversParentTypes['WakeTheSunMissionSettings'] = ResolversParentTypes['WakeTheSunMissionSettings']> = {
  difficulty?: Resolver<ResolversTypes['WakeTheSunMissionDifficulty'], ParentType, ContextType>;
  obstacleCount?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
};

export type Resolvers<ContextType = any> = {
  Alarm?: AlarmResolvers<ContextType>;
  AlarmInsights?: AlarmInsightsResolvers<ContextType>;
  AuthResponse?: AuthResponseResolvers<ContextType>;
  DailyLimitations?: DailyLimitationsResolvers<ContextType>;
  Date?: GraphQLScalarType;
  DateTime?: GraphQLScalarType;
  MathMissionSettings?: MathMissionSettingsResolvers<ContextType>;
  MissionSettings?: MissionSettingsResolvers<ContextType>;
  MissionSettingsForRoutine?: MissionSettingsForRoutineResolvers<ContextType>;
  Mutation?: MutationResolvers<ContextType>;
  Notification?: NotificationResolvers<ContextType>;
  ObjectHuntMissionSettings?: ObjectHuntMissionSettingsResolvers<ContextType>;
  OneAlarmStatistic?: OneAlarmStatisticResolvers<ContextType>;
  PushUpsMissionSettings?: PushUpsMissionSettingsResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  ReferralProgram?: ReferralProgramResolvers<ContextType>;
  Review?: ReviewResolvers<ContextType>;
  RoutineMissionSettings?: RoutineMissionSettingsResolvers<ContextType>;
  StretchMissionSettings?: StretchMissionSettingsResolvers<ContextType>;
  Subscription?: SubscriptionResolvers<ContextType>;
  User?: UserResolvers<ContextType>;
  UserDTO?: UserDtoResolvers<ContextType>;
  UserInfo?: UserInfoResolvers<ContextType>;
  WakeReceipt?: WakeReceiptResolvers<ContextType>;
  WakeTheSunMissionSettings?: WakeTheSunMissionSettingsResolvers<ContextType>;
};

export type DirectiveResolvers<ContextType = any> = {
  constraint?: ConstraintDirectiveResolver<any, any, ContextType>;
};
