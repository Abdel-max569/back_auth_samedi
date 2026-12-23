export interface LoginInput {
    email: string;
    password: string;
}
export interface UserInput {
    name: string;
    email: string;
    role?: string;
    password: string;
}
export declare class User {
    id: number;
    name: string;
    email: string;
    role: string;
    password?: string;
    constructor(id: number, name: string, email: string, role?: string);
}
export interface UsersDb {
    last_id: number;
    data: User[];
}
//# sourceMappingURL=user.d.ts.map