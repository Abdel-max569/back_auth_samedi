export interface LoginInput {
    email: string,
    password: string
}

export interface UserInput {
    name: string;
    email: string;
    role?: string;
    password: string
}

export class User {
    id: number;
    name: string;
    email: string;
    role: string;
    password?: string

    constructor(id: number, name: string, email: string, role: string = "user") {
        this.id = id;
        this.name = name;
        this.email = email;
        this.role = role;
    }
}

export interface UsersDb {
    last_id: number;
    data: User[];
}

