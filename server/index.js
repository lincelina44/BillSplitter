const express = require("express");
const multer = require("multer");
const cors = require("cors");
const vision = require("@google-cloud/vision");
const pool = require("./db");

const app = express();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

const client = new vision.ImageAnnotatorClient();
app.use(cors());

app.post("/api/ocr", upload.single("receipt"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "No receipt image uploaded.",
      });
    }

    const [result] = await client.documentTextDetection({
      image: { content: req.file.buffer },
    });

    const text = result.fullTextAnnotation?.text ?? "";

    res.json({ text });
  } catch (error) {
    console.error("OCR error:", error.message);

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
