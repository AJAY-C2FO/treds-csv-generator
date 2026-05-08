import * as fs from "fs";
import * as crypto from "crypto";
import { parse } from "csv-parse/sync";
import { stringify } from "csv-stringify/sync";
import * as path from "path";

// ─────────────────────────────────────────────
// CONFIG
// ─────────────────────────────────────────────
const AES_KEY = process.env.AES_KEY || "";         // 👈 AES_KEY=yourkey npx ts-node decrypt-pan.ts
const INPUT_CSV = "/Users/ajay/Desktop/pan.csv";   // 👈 input CSV path
const ENCRYPTED_COLUMN = "pan";                    // 👈 encrypted column name
const OUTPUT_CSV = path.join(
    path.dirname(INPUT_CSV),
    path.basename(INPUT_CSV, ".csv") + "_decrypted.csv"
);

// ─────────────────────────────────────────────
// AES Cipher — exact match with production aes.service.ts
// decryptUsingIVFromKey:
//   key → SHA256(key) = 32-byte keyBuffer
//   IV  = keyBuffer.slice(0, 16)
//   Algo = AES-256-CBC
// ─────────────────────────────────────────────
class AESCipher {
    private getSHA256Hash(data: string): Buffer {
        return crypto.createHash("sha256").update(data).digest();
    }

    private decryptUsingExistingIV(data: string, key: Buffer, iv: Buffer): string {
        const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
        let decrypted = decipher.update(Buffer.from(data, "base64"));
        decrypted = Buffer.concat([decrypted, decipher.final()]);
        return decrypted.toString("utf8");
    }

    decryptUsingIVFromKey(data: string, key: string): string {
        try {
            const keyBuffer = this.getSHA256Hash(key); // SHA256(key) → 32 bytes
            const iv = keyBuffer.slice(0, 16);         // IV = first 16 bytes of hash
            return this.decryptUsingExistingIV(data, keyBuffer, iv);
        } catch {
            return "[DECRYPT_FAILED]";
        }
    }
}

// ─────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────
function main() {
    if (!fs.existsSync(INPUT_CSV)) {
        console.error(`❌ Input file not found: ${INPUT_CSV}`);
        process.exit(1);
    }

    if (!AES_KEY) {
        console.error(`❌ AES_KEY is not set.`);
        console.log(`   Run: AES_KEY=yourKey npx ts-node decrypt-pan.ts`);
        process.exit(1);
    }

    console.log(`📂 Reading: ${INPUT_CSV}`);
    const fileContent = fs.readFileSync(INPUT_CSV, "utf8");

    const records: Record<string, string>[] = parse(fileContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
    });

    if (records.length === 0) {
        console.error("❌ No data found in CSV.");
        process.exit(1);
    }

    const columns = Object.keys(records[0]);
    console.log(`📋 Columns found: ${columns.join(", ")}`);

    if (!columns.includes(ENCRYPTED_COLUMN)) {
        console.error(`❌ Column "${ENCRYPTED_COLUMN}" not found in CSV.`);
        console.log(`   Available columns: ${columns.join(", ")}`);
        process.exit(1);
    }

    const aesCipher = new AESCipher();
    const decryptedColumn = ENCRYPTED_COLUMN + "_decrypted";
    let successCount = 0;
    let failCount = 0;

    const output = records.map((row, index) => {
        const encryptedPan = row[ENCRYPTED_COLUMN];

        if (!encryptedPan || encryptedPan.trim() === "") {
            return { ...row, [decryptedColumn]: "" };
        }

        const decryptedPan = aesCipher.decryptUsingIVFromKey(encryptedPan.trim(), AES_KEY);

        if (decryptedPan === "[DECRYPT_FAILED]") {
            failCount++;
            console.warn(`⚠️  Row ${index + 2}: Decrypt failed — "${encryptedPan.substring(0, 20)}..."`);
        } else {
            successCount++;
        }

        return { ...row, [decryptedColumn]: decryptedPan };
    });

    const outputContent = stringify(output, { header: true });
    fs.writeFileSync(OUTPUT_CSV, outputContent, "utf8");

    console.log(`\n✅ Done!`);
    console.log(`   Total rows   : ${records.length}`);
    console.log(`   Decrypted    : ${successCount}`);
    console.log(`   Failed       : ${failCount}`);
    console.log(`   Output saved : ${OUTPUT_CSV}`);
    console.log(`   New column   : "${decryptedColumn}"`);
}

main();
