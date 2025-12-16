const express = require("express");
const path = require("path");
const mongoose = require("mongoose");
const fetch = require("node-fetch");
const cookieParser = require("cookie-parser");

const app = express();

const MONGO_URL = "mongodb://localhost:27017/farmerAI";
const GEMINI_API_KEY = "AIzaSyAktkAT2tIjtEG5Hq0cQN932cpDR9iq9NU";

/* ---------------- This is the connection of DB ---------------- */
mongoose.connect(MONGO_URL)
  .then(() => console.log("✅ MongoDB connected"))
  .catch(err => console.log(err));

/* ---------------- Here are all the MODELS and SCHEMAS ---------------- */
const userSchema = new mongoose.Schema({
  email: String,
  password: String
});
const User = mongoose.model("User", userSchema);

const querySchema = new mongoose.Schema({
  userEmail: String,
  name: String,
  phone: String,
  location: String,
  soilType: String,
  crop: String,
  issueType: String,
  description: String,
  language: String,
  chatHistory: Array,
  rating: String
}, { timestamps: true });

querySchema.index({ userEmail: 1 });
const FarmingQuery = mongoose.model("FarmingQuery", querySchema);

const contactSchema = new mongoose.Schema({
  userEmail: String,
  subject: String,
  message: String
}, { timestamps: true });

const feedbackSchema = new mongoose.Schema({
  userEmail: String,
  rating: Number,
  message: String
}, { timestamps: true });

const Contact = mongoose.model("Contact", contactSchema);
const Feedback = mongoose.model("Feedback", feedbackSchema);


/* ---------------- Here are all the MIDDLEWARES ---------------- */
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

/* ---------------- This is the AUTH MIDDLEWARE by which we can tell that the user is logged in or not via COOKIES ---------------- */
function requireLogin(req, res, next) {
  if (!req.cookies.userEmail) return res.redirect("/login");
  next();
}

/* ---------------- Here are all the ROUTES present ---------------- */

app.get("/", (_, res) => res.sendFile(path.join(__dirname, "public/index.html")));

app.get("/login", (_, res) => res.sendFile(path.join(__dirname, "public/login.html")));

app.get("/home", requireLogin, (_, res) => res.sendFile(path.join(__dirname, "public/home.html")));

app.get("/about", (_, res) => res.sendFile(path.join(__dirname, "public/about.html")));

app.get("/query-form", requireLogin, (_, res) => res.sendFile(path.join(__dirname, "public/query-form.html")));

app.get("/history", requireLogin, (_, res) => res.sendFile(path.join(__dirname, "public/history.html")));

app.get("/chat/:id", requireLogin, (_, res) => res.sendFile(path.join(__dirname, "public/chat.html")));

app.get("/help", (_, res) => res.sendFile(path.join(__dirname, "public", "help.html")));

app.get("/faq", (_, res) => res.sendFile(path.join(__dirname, "public", "faq.html")));

app.get("/contact", (_, res) => res.sendFile(path.join(__dirname, "public", "contact.html")));

app.get("/feedback", (_, res) => res.sendFile(path.join(__dirname, "public", "feedback.html")));

app.get("/terms", (_, res) => res.sendFile(path.join(__dirname, "public", "terms.html")));

app.get("/privacy", (_, res) => res.sendFile(path.join(__dirname, "public", "privacy.html")));

/* ---------------- This is for the LOGIN/SIGNUP system ---------------- */
app.post("/home", async (req, res) => {
  const { email, password } = req.body;

  let user = await User.findOne({ email });

  if (!user) {
    await User.create({ email, password });
    res.cookie("userEmail", email);
    return res.redirect("/home?type=new");
  }

  if (user.password !== password) {
    return res.redirect("/login?error=wrong-password");
  }

  res.cookie("userEmail", email);
  res.redirect("/home?type=old");
});

/* ---------------- This is for the CONTACT and FEEDBACK forms ---------------- */

app.post("/contact", requireLogin, async (req, res) => {
  await Contact.create({
    userEmail: req.cookies.userEmail,
    subject: req.body.subject,
    message: req.body.message
  });

  res.redirect("/home?contact=success");
});

app.post("/feedback", requireLogin, async (req, res) => {
  await Feedback.create({
    userEmail: req.cookies.userEmail,
    rating: req.body.rating,
    message: req.body.message
  });

  res.redirect("/home?feedback=success");
});


/* ---------------- This is for the LOGOUT, and after logging out the COOKIE should be cleared ---------------- */
app.post("/logout", (_, res) => {
  res.clearCookie("userEmail");
  res.json({ ok: true });
});

/* ---------------- If I want to see the USER INFO I cann manually go to this route to check the Email of the USER ---------------- */
app.get("/api/me", (req, res) => {
  res.json({ email: req.cookies.userEmail || null });
});

/* ---------------- This is the HISTORY API, and it is helping to display the latest history ---------------- */
app.get("/api/history", async (req, res) => {
  const email = req.cookies.userEmail;
  if (!email) return res.status(401).json([]);

  const data = await FarmingQuery.find({ userEmail: email })
    .sort({ createdAt: -1 });

  res.json(data);
});

/* ---------------- when I SUBMIT the QUERY then it leads to the CHATBOT page on which the AI is present ---------------- */
app.post("/query-form", async (req, res) => {
  const email = req.cookies.userEmail;
  if (!email) return res.redirect("/login");

  const saved = await FarmingQuery.create({
    ...req.body,
    userEmail: email
  });

  res.redirect(`/chat/${saved._id}`);
});

/* ---------------- This is for the GEMINI API call and the instructions given to the bot by US ---------------- */
async function callGemini(system, user) {
  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
    GEMINI_API_KEY;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{
        role: "user",
        parts: [{ text: system + "\n\n" + user }]
      }]
    })
  });

  const data = await response.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "No response";
}

/* ---------------- This is for the AI to ANSWER ---------------- */
app.post("/api/answer/:id", async (req, res) => {
  const q = await FarmingQuery.findById(req.params.id);
  if (!q) return res.status(404).json({ error: "Not found" });

  const prompt = `
Farmer: ${q.name}
Crop: ${q.crop}
Issue: ${q.issueType}
Description: ${q.description}
`;

  const answer = await callGemini("You are Raghu. Reply simple.", prompt);
  res.json({ answer });
});

/* ---------------- This is used to SAVE the RATING to the DB ---------------- */
app.post("/api/rating/:id", async (req, res) => {
  await FarmingQuery.findByIdAndUpdate(req.params.id, { rating: req.body.rating });
  res.json({ ok: true });
});

/* ---------------- This is for the FOLLOWUP CHAT, if the user want to know more about the query ---------------- */
app.post("/api/followup/:id", async (req, res) => {
  const q = await FarmingQuery.findById(req.params.id);
  const reply = await callGemini("Continue conversation.", req.body.message);

  await FarmingQuery.findByIdAndUpdate(req.params.id, {
    $push: { chatHistory: { role: "user", text: req.body.message } }
  });

  res.json({ reply });
});

app.listen(3000, () => console.log("http://localhost:3000"));
