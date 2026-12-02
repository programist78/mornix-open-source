export interface CreateScannedFoodInput {
    token: string;
    imageUrl?: string;
    createdAt: string;
    language: string;
    foodDescription?: string
    userComment?: string
}

export interface CreateScannedFoodUserIdInput extends Omit<CreateScannedFoodInput, 'token'> {
    userId: string;
}
