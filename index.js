const express = require("express");
const fs = require("fs");
const axios = require("axios");
const FormData = require("form-data");
const path = require("path");

const app = express();
app.use(express.json({ limit: "50mb" }));

const PORT = process.env.PORT || 3000;
const DISCORD_WEBHOOK = process.env.DISCORD_WEBHOOK;
const SECRET_TOKEN = process.env.SECRET_TOKEN;

// Logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Health check
app.get("/", (req, res) => res.send("Server is running"));

// Fetch endpoint: downloads .rbxlx and posts to Discord
app.get("/fetch/:placeId", async (req, res) => {
  try {
    const { placeId } = req.params;
    const token = req.query.token;

    if (!placeId) return res.status(400).send("Missing placeId");
    if (!token || token !== SECRET_TOKEN) return res.status(401).send("Unauthorized");

    console.log("Fetching place:", placeId);

    const robloxUrl = `https://assetdelivery.roblox.com/v1/asset?id=${placeId}`;
    const robloxResp = await axios.get(robloxUrl, { responseType: "arraybuffer" });

    const filename = `place_${placeId}.rbxlx`;
    const filepath = path.join(__dirname, filename);
    fs.writeFileSync(filepath, robloxResp.data);
    console.log("Saved file:", filepath, "size:", fs.statSync(filepath).size);

    const form = new FormData();
    form.append("file", fs.createReadStream(filepath));
    await axios.post(DISCORD_WEBHOOK, form, { headers: form.getHeaders() });

    fs.unlinkSync(filepath);
    console.log("File uploaded to Discord");

    res.send("✅ RBXLX file fetched and uploaded to Discord");
  } catch (err) {
    console.error("ERROR:", err.response?.status, err.response?.data || err.message);
    res.status(500).send("Server error");
  }
});

app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
