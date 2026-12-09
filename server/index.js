const path = require("path");

require("dotenv").config({
  path: path.join(__dirname, ".env"),
  override: true,
});

const express = require("express");
const multer = require("multer");
const cors = require("cors");
const vision = require("@google-cloud/vision");
const pool = require("./db");
const { parseReceiptAI } = require("./aiParser");
const { createOcrSecurity } = require("./ocrSecurity");

const app = express();
const protectOcr = createOcrSecurity({
  supabaseUrl: process.env.SUPABASE_URL,
  publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY,
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

const client = new vision.ImageAnnotatorClient();
app.use(cors());

app.post("/api/ocr", protectOcr, upload.single("receipt"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "No receipt image uploaded.",
      });
    }

    // Step 1: Google Vision OCR
    const [result] = await client.documentTextDetection({
      image: { content: req.file.buffer },
    });

    const text = result.fullTextAnnotation?.text ?? "";

    console.log("OCR text extracted:", text.length, "characters");

    // Step 2: Gemini AI parsing
    let receipt = null;

    if (text.trim()) {
      try {
        receipt = await parseReceiptAI(text);

        console.log("Gemini parsed:", receipt.items.length, "items");
      } catch (error) {
        console.error("Gemini parsing failed.");
      }
    }

    // Step 3: Return OCR and AI data
    res.json({
      text,
      blocks: [],
      receipt,
    });
  } catch (error) {
    console.error("OCR processing failed.");

    res.status(500).json({
      error: "Receipt scanning failed.",
    });
  }
});

app.get("/api/test-db", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.json({
      message: "Database connected!",
      time: result.rows[0].now,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Database connection failed",
    });
  }
});

app.listen(3000, "0.0.0.0", () => {
  console.log("OCR server running on port 3000");
});
