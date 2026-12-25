import express, { type NextFunction, type Request, type Response } from "express";
import { readJsonFrom, writeJsonInto } from "./json_file_utils.js";
import { User, type UserInput, type UsersDb, type LoginInput } from "./user.js";

import swaggerUi from "swagger-ui-express";
import swaggerDocument from "./swagger-output.json" with { type: "json" };

import bcrypt from "bcrypt";
import jwt from 'jsonwebtoken';

const app = express();
const PORT = 3000;
const DB_PATH = "./src/users.json";


const ROLES_PERMISSIONS: Record<string, string[]> = {
    user: ["users:read_one"],
    moderator: ["users:read_all", "users:read_one", "users:update"],
    admin: ["users:read_all", "users:read_one", "users:update", "users:delete"],
};



// const requirePermission = (permission) => {
//   return (req: Request, res: Response, next: NextFunction) => {
//     if(){}

//     next();
//   };
// };



app.use(express.json());
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

async function loadUsersDb(): Promise<UsersDb> {
    const raw = await readJsonFrom(DB_PATH);
    if (!raw || typeof raw !== "object") {
        return { last_id: 0, data: [] };
    }

    const db = raw as Partial<UsersDb>;
    return {
        last_id: typeof db.last_id === "number" ? db.last_id : 0,
        data: Array.isArray(db.data) ? db.data : [],
    };
}

app.get("/", (req: Request, res: Response) => {
    res.send("Welcome to Users API");
});


//Login
app.post("/login", async (req: Request, res: Response) => {
    // 1 Recuperer leemail et la password
    const { email, password } = req.body as LoginInput


    // Validation
    if (!email || !password) {
        return res.status(400).json({ message: "email and password are required" });
    }

    // 2 Rechercher le user ayant cet email
    const db = await loadUsersDb();
    const findIdUser = db.data.find((user) => user.email === email);

    if (!findIdUser?.password) {
        return res.status(401).json({ message: "Invalide credentials" });
    }

    // 3 S'il existe on va comparer son hash password avec notre password
    const passwordMatch = await bcrypt.compare(password, findIdUser.password);

    if (!passwordMatch) {
        return res.status(401).json({ message: "Invalide credentials" });
    }

    // 4 Generer le token
    const token = jwt.sign(
        {
            id: findIdUser.id,
            name: findIdUser.name,
            email: findIdUser.email,
            role: findIdUser.role
        },
        "cle", { expiresIn: '8h' }
    )
    console.log(token);


    return res.json({ token });
});


export interface UserInfo {
    id: number;
    name: string;
    email: string;
    role: string;
    iat?: number;
    exp?: number;
}


const requireAuth = (req: Request, res: Response, next: NextFunction) => {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
        return res.status(401).json({ 
            message: "Accès privé. Veuillez vous connecter d'abord via POST /login." 
        });
    }

    try {
        res.locals.user = jwt.verify(token, "cle");
        next();
    } catch {
        return res.status(401).json({ 
            message: "Session expirée ou invalide. Veuillez vous reconnecter via POST /login." 
        });
    }
};



const CheckPermissionUser = (permissionNecessaire: Array<string>) => {
    return (req: Request, res: Response, next: NextFunction) => {
        // console.log(req.headers);
        const authHeader = req.headers.authorization;

        const token = authHeader?.split(" ")[1];
        if (!token) {
            return res.status(401).json({ message: "Accès refusé : format de token invalide" });
        }

        try {
            const userInfo = jwt.verify(token, "cle") as UserInfo;
            console.log("Infos user :", userInfo);

            const permissions = ROLES_PERMISSIONS[userInfo.role] ?? [];
            console.log("Permissions :", permissions);

            console.log("Permission necessaire :", permissionNecessaire);

            const hasAllPermissions = permissionNecessaire.every((perm) =>
                permissions.includes(perm)
            );

            console.log(hasAllPermissions);

            if (!hasAllPermissions) {
                return res.status(403).json({
                    message: "Accès interdit : vous n'avez pas les permissions nécessaires",
                });
            }

            next();
        } catch (error) {
            return res.status(401).json({ message: "Token invalide ou expiré" });
        }
    }
}


// CREATE - Ajouter un utilisateur
app.post("/register", async (req: Request, res: Response) => {
    const { name, email, role, password } = req.body as UserInput;

    if (!name || !email || !password) {
        return res.status(400).json({ message: "name , email and password are required" });
    }

    const db = await loadUsersDb();

    const emailExists = db.data.some(
        (u) => u.email.toLowerCase() === email.toLowerCase()
    );
    if (emailExists) {
        return res.status(409).json({ message: "Email already in use" });
    }

    const id = db.last_id + 1;
    const user = new User(id, name, email, role ?? "user",);
    user.password = await bcrypt.hash(password, 15);
    db.last_id = id;
    db.data.push(user);

    await writeJsonInto(DB_PATH, db as unknown as JSON);

    return res.status(201).json(user);
});

// READ ALL - Lister les utilisateurs
app.get("/users", requireAuth,CheckPermissionUser(["users:read_all", "users:read_one"]), async (req: Request, res: Response) => {

    const db = await loadUsersDb();
    return res.json(db.data);
});

// READ ONE - Récupérer un utilisateur par id
app.get("/users/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
        return res.status(400).json({ message: "Invalid id" });
    }

    const db = await loadUsersDb();
    const user = db.data.find((u) => u.id === id);

    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    return res.json(user);
});

// UPDATE - Mettre à jour un utilisateur
app.put("/users/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
        return res.status(400).json({ message: "Invalid id" });
    }

    const { name, email, role } = req.body as Partial<UserInput>;
    const db = await loadUsersDb();
    const index = db.data.findIndex((u) => u.id === id);

    if (index === -1) {
        return res.status(404).json({ message: "User not found" });
    }

    const current = db.data[index];
    if (!current) {
        return res.status(404).json({ message: "User not found" });
    }

    if (email) {
        const duplicate = db.data.some(
            (u) => u.id !== id && u.email.toLowerCase() === email.toLowerCase()
        );
        if (duplicate) {
            return res.status(409).json({ message: "Email already in use" });
        }
    }

    const updatedUser = new User(
        current.id,
        name ?? current.name,
        email ?? current.email,
        role ?? current.role
    );

    db.data[index] = updatedUser;
    await writeJsonInto(DB_PATH, db as unknown as JSON);

    return res.json(updatedUser);
});

// DELETE - Supprimer un utilisateur
app.delete("/users/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
        return res.status(400).json({ message: "Invalid id" });
    }

    const db = await loadUsersDb();
    const index = db.data.findIndex((u) => u.id === id);

    if (index === -1) {
        return res.status(404).json({ message: "User not found" });
    }

    const [deleted] = db.data.splice(index, 1);
    await writeJsonInto(DB_PATH, db as unknown as JSON);

    return res.json({ message: "User deleted", user: deleted });
});

app.listen(PORT, () => {
    console.log(`Users API listen on 127.0.0.1:${PORT}/`);
});