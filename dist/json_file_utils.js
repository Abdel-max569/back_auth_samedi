import { readFile, writeFile } from "node:fs/promises";
export async function writeJsonInto(filePath, data) {
    // Vérifier que le fichier exist
    await writeFile(filePath, JSON.stringify(data));
}
export async function readJsonFrom(filePath) {
    try {
        return JSON.parse(await readFile(filePath, "utf-8"));
    }
    catch (error) {
        console.log(error);
    }
}
//# sourceMappingURL=json_file_utils.js.map