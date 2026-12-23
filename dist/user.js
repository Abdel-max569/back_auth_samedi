export class User {
    id;
    name;
    email;
    role;
    password;
    constructor(id, name, email, role = "user") {
        this.id = id;
        this.name = name;
        this.email = email;
        this.role = role;
    }
}
//# sourceMappingURL=user.js.map