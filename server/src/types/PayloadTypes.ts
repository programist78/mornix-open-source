export interface Payload {
    id: string;
}

export interface ResetCodePayload {
    email: string;
    resetCode: number;
}
