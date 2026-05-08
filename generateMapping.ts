import * as fs from "fs";
import * as path from "path";

const BUYER_FILE = "buyer.csv";
const INVOICE_FOLDER = "./invoices";
const OUTPUT_FILE = "buyer_file_mapping.csv";

// Normalize
function normalize(str: string): string {
    return str.trim().toLowerCase();
}

// Extract buyer key from name
function extractFileKey(name: string): string {
    const match = name.toLowerCase().match(/buyer\s*(\d+)/);
    if (match) {
        return `buyer${match[1]}`;
    }
    return "";
}

async function generateMapping() {
    console.log("🚀 Starting mapping generation...\n");

    const content = fs.readFileSync(BUYER_FILE, "utf-8");
    const lines = content.split("\n").filter(l => l.trim() !== "");

    const files = fs.readdirSync(INVOICE_FOLDER);

    const output: string[] = [];
    output.push("entityId,filePath,fileName");

    let success = 0;
    let failed = 0;

    for (let i = 1; i < lines.length; i++) {
        const [entityId, name] = lines[i].split(",");

        if (!entityId || !name) continue;

        const fileKey = extractFileKey(name);

        if (!fileKey) {
            console.error(`❌ Could not extract key from: ${name}`);
            failed++;
            continue;
        }

        // Direct file generation (FASTEST & BEST)
        const expectedFile = `invoices_performance_testing_${fileKey}.csv`;

        if (files.includes(expectedFile)) {
            const fullPath = path.resolve(INVOICE_FOLDER, expectedFile);

            output.push(`${entityId},${fullPath},${expectedFile}`);
            success++;
        } else {
            console.error(`❌ File not found: ${expectedFile}`);
            failed++;
        }
    }

    fs.writeFileSync(OUTPUT_FILE, output.join("\n"));

    console.log("\n✅ Mapping file generated:", OUTPUT_FILE);
    console.log(`✔ Success: ${success}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`📦 Total Buyers: ${lines.length - 1}`);

    if (failed > 0) {
        console.warn("\n⚠️ Fix missing files before JMeter run");
    } else {
        console.log("\n🚀 Ready for JMeter execution!");
    }
}

generateMapping();
