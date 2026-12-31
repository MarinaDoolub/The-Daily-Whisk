//server script
import express from "express";
import session from "express-session";
import {MongoClient, ObjectId} from "mongodb";
import fileUpload from 'express-fileupload';
import { v4 as uuidv4 } from 'uuid';
import { config as loadEnv } from 'dotenv';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import axios from 'axios';


//----- CONFIGURATION -----
const STUDENT_ID = 'M01085595'; 
const PORT = 8080;
const projectRoot = dirname(fileURLToPath(import.meta.url));
const uploadsDirectory = join(projectRoot, 'uploads');
loadEnv({ path: join(projectRoot, '.env') });

// ----- Start the web server -----
const app = express();
app.use(express.json());
 // remembers who is logged in
app.use(session({                        
  secret: process.env.SESSION_SECRET || 'daily-whisk-local-development-secret',
  resave: false,
  saveUninitialized: false
}));
app.use(express.static(projectRoot));
app.get('/', (req, res) => {
  res.sendFile(join(projectRoot, 'html', 'index.html'));
});

// ----- Connect to the database -----
const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017');
await client.connect();
const db = client.db('bakingsocial');
const users = db.collection('users');
await users.createIndex({ username: 1 }, { unique: true });

// Blocks anyone who is not logged in
function requireLogin(req, res, next) {
  res.set('Cache-Control', 'no-store');
  if (!req.session.username) {
    return res.status(401).json({ message: 'Please log in' });
  }
  next();
}

app.post(`/${STUDENT_ID}/users`, async (req, res) => {
  // Grab everything the browser sent
  const { username, password, confirmPassword, email, bio, age } = req.body;

  // Check the required boxes again (never trust the browser alone)
  if (!username || !password || !email || !age) {
    return res.status(400).json({ message: 'Please fill in all required boxes' });
  }
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    return res.status(400).json({
      message: 'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number.'
    });
  }
  if (password !== confirmPassword) {
    return res.status(400).json({ message: 'Passwords do not match' });
  }

  // Is the name taken?
  const taken = await users.findOne({ username });
  if (taken) {
    return res.status(409).json({ message: 'Username already taken' });
  }

  // Save the new user, with the extra boxes too
  await users.insertOne({
    username,
    email,
    bio: bio || '',
    age: Number(age),   // the browser sends age as text, so turn it into a number
    password,
    following: []
  });

  res.json({ message: 'Registered' });
});

//----- LOGIN / LOGOUT -----
app.post(`/${STUDENT_ID}/login`, async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required' });
  }

  const user = await users.findOne({ username });
  if (!user) {
    return res.status(401).json({ message: 'Wrong username or password' });
  }

  if (password !== user.password) {
    return res.status(401).json({ message: 'Wrong username or password' });
  }

  await new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        reject(error);
        return;
      }

      req.session.username = user.username;
      req.session.save((saveError) => {
        if (saveError) {
          reject(saveError);
          return;
        }
        resolve();
      });
    });
  });
  res.json({ message: 'Login successful', username: user.username });
});

// ----- CHECK LOGIN STATUS: GET /login -----
app.get(`/${STUDENT_ID}/login`, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ loggedIn: !!req.session.username });
});

// ----- LOGOUT: DELETE /login -----
app.delete(`/${STUDENT_ID}/login`, (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ message: 'Logged out' });
  });
});


// ----- SEARCH USERS: GET /users?q=tom -----
app.get(`/${STUDENT_ID}/users`, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const q = String(req.query.q || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const found = await users
    .find({ username: { $regex: q, $options: 'i' } })
    .project({ username: 1, _id: 0 })   // only send usernames, never passwords
    .toArray();
  const currentUser = req.session.username
    ? await users.findOne({ username: req.session.username }, { projection: { following: 1 } })
    : null;
  const following = currentUser?.following || [];

  res.json(found.map(({ username }) => ({
    username,
    followed: following.includes(username),
    isSelf: username === req.session.username
  })));
});

// ----- A new shelf in the database for posts -----
const contents = db.collection('contents');

// ----- CATEGORIZE RECIPES -----
const recipeCategoryRules = [
  ['Cookies', /\b(?:cookies?|biscuits?)\b/i],
  ['Cakes', /\b(?:cakes?|cheesecakes?)\b/i],
  ['Bread', /\b(?:bread|loaves?|sourdough|baguettes?|focaccia|bagels?)\b/i],
  ['Pastries', /\b(?:pastries|pastry|croissants?|danishes?|strudel|puff pastry|phyllo|filo)\b/i],
  ['Pies & Tarts', /\b(?:pies?|tarts?|quiche)\b/i],
  ['Muffins & Cupcakes', /\b(?:muffins?|cupcakes?)\b/i],
  ['Desserts', /\b(?:brownies?|fudge|truffles?|puddings?|macarons?|desserts?)\b/i]
];

// Categorizes a recipe based on its title and text using the defined rules
function categorizeRecipe({ title, text }) {
  const recipeTitle = String(title || '');
  const recipeText = String(text || '');
  for (const [category, pattern] of recipeCategoryRules) {
    if (pattern.test(recipeTitle)) {
      return category;
    }
  }
  // If no category is found in the title, check the text
  for (const [category, pattern] of recipeCategoryRules) {
    if (pattern.test(recipeText)) {
      return category;
    }
  }
  return 'Other';
}

// ----- MAKE A POST: POST /contents (login needed) -----
app.post(`/${STUDENT_ID}/contents`, requireLogin, async (req, res) => {
  const { title, text, media, image, mediaType } = req.body;
  if (!title || !text) {
    return res.status(400).json({ error: 'Title and text are required' });
  }
  if (mediaType && !['image', 'video'].includes(mediaType)) {
    return res.status(400).json({ error: 'Media must be an image or video' });
  }
  await contents.insertOne({
    username: req.session.username, // who wrote it
    title,
    text,
    category: categorizeRecipe({ title, text }),
    media: typeof media === 'string' ? media : (typeof image === 'string' ? image : null),
    mediaType: mediaType === 'video' ? 'video' : 'image',
    likes: [],
    comments: [],
    createdAt: new Date()
  });
  res.json({ message: 'Post shared' });
});

// ----- EDIT A POST: PATCH /contents/:contentId (login needed) -----
app.patch(`/${STUDENT_ID}/contents/:contentId`, requireLogin, async (req, res) => {
  if (!ObjectId.isValid(req.params.contentId)) {
    return res.status(400).json({ message: 'Invalid post ID' });
  }

  // Validate title and text
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (!title || !text) {
    return res.status(400).json({ message: 'Title and caption are required' });
  }


  // Update the post in the database, ensuring that only the owner can edit it
  const result = await contents.updateOne(
    { _id: new ObjectId(req.params.contentId), username: req.session.username },
    {
      $set: {
        title,
        text,
        category: categorizeRecipe({ title, text }),
        updatedAt: new Date()
      }
    }
  );
  // If no post was matched, it means either the post doesn't exist or the user is not the owner
  if (result.matchedCount === 0) {
    return res.status(404).json({ message: 'Post not found' });
  }

  res.json({ message: 'Post updated' });
});

// ----- DELETE A POST: DELETE /contents/:contentId (login needed) -----
app.delete(`/${STUDENT_ID}/contents/:contentId`, requireLogin, async (req, res) => {
  if (!ObjectId.isValid(req.params.contentId)) {
    return res.status(400).json({ message: 'Invalid post ID' });
  }

  // Delete the post from the database, ensuring that only the owner can delete it
  const result = await contents.deleteOne({
    _id: new ObjectId(req.params.contentId),
    username: req.session.username
  });
  if (result.deletedCount === 0) {
    return res.status(404).json({ message: 'Post not found' });
  }

  res.json({ message: 'Post deleted' });
});

// ----- SEARCH POSTS: GET /contents?q=cake (login needed) -----
app.get(`/${STUDENT_ID}/contents`, requireLogin, async (req, res) => {
  const q = String(req.query.q || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const found = await contents
    .find({ $or: [
      { title: { $regex: q, $options: 'i' } },
      { text: { $regex: q, $options: 'i' } },
      { username: { $regex: q, $options: 'i' } }
    ] })
    .sort({ createdAt: -1 })   // newest first
    .toArray();
    // Add the category, likes, comments, and liked status to each post before sending the response
  res.json(found.map((post) => {
    const likes = post.likes || [];
    return {
      ...post,
      category: post.category || categorizeRecipe(post),
      likes,
      comments: post.comments || [],
      liked: likes.includes(req.session.username)
    };
  }));
});

// ----- LIKE A POST: POST /contents/:contentId/like (login needed) -----
app.post(`/${STUDENT_ID}/contents/:contentId/like`, requireLogin, async (req, res) => {
  if (!ObjectId.isValid(req.params.contentId)) {
    return res.status(400).json({ message: 'Invalid post ID' });
  }

  // Use $addToSet to add the username to the likes array only if it's not already there
  const postId = new ObjectId(req.params.contentId);
  const result = await contents.updateOne(
    { _id: postId },
    { $addToSet: { likes: req.session.username } }
  );
  // If no post was matched, it means the post doesn't exist
  if (result.matchedCount === 0) {
    return res.status(404).json({ message: 'Post not found' });
  }

  // Retrieve the updated post to get the current number of likes
  const post = await contents.findOne({ _id: postId }, { projection: { likes: 1 } });
  res.json({ liked: true, likes: post.likes.length });
});

// ----- UNLIKE A POST: DELETE /contents/:contentId/like (login needed) -----
app.delete(`/${STUDENT_ID}/contents/:contentId/like`, requireLogin, async (req, res) => {
  if (!ObjectId.isValid(req.params.contentId)) {
    return res.status(400).json({ message: 'Invalid post ID' });
  }

  // Use $pull to remove the username from the likes array
  const postId = new ObjectId(req.params.contentId);
  const result = await contents.updateOne(
    { _id: postId },
    { $pull: { likes: req.session.username } }
  );
  // If no post was matched, it means the post doesn't exist
  if (result.matchedCount === 0) {
    return res.status(404).json({ message: 'Post not found' });
  }

  // Retrieve the updated post to get the current number of likes
  const post = await contents.findOne({ _id: postId }, { projection: { likes: 1 } });
  res.json({ liked: false, likes: post.likes?.length || 0 });
});

// ---- COMMENTS AND REPLIES -----
app.post(`/${STUDENT_ID}/contents/:contentId/comments`, requireLogin, async (req, res) => {
  if (!ObjectId.isValid(req.params.contentId)) {
    return res.status(400).json({ message: 'Invalid post ID' });
  }

  // Validate the comment text
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 1000) {
    return res.status(400).json({ message: 'Comments must be between 1 and 1000 characters' });
  }

  // Create a new comment object with a unique ID and the current timestamp
  const comment = {
    id: uuidv4(),
    username: req.session.username,
    text,
    createdAt: new Date(),
    replies: []
  };
  // Add the comment to the post's comments array in the database
  const result = await contents.updateOne(
    { _id: new ObjectId(req.params.contentId) },
    { $push: { comments: comment } }
  );
  // If no post was matched, it means the post doesn't exist
  if (result.matchedCount === 0) {
    return res.status(404).json({ message: 'Post not found' });
  }

  res.status(201).json({ comment });
});

//---- REPLY TO A COMMENT: POST /contents/:contentId/comments/:commentId/replies (login needed) -----
app.post(`/${STUDENT_ID}/contents/:contentId/comments/:commentId/replies`, requireLogin, async (req, res) => {
  if (!ObjectId.isValid(req.params.contentId)) {
    return res.status(400).json({ message: 'Invalid post ID' });
  }

  // Validate the reply text
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 1000) {
    return res.status(400).json({ message: 'Replies must be between 1 and 1000 characters' });
  }

  // Create a new reply object with a unique ID and the current timestamp
  const reply = {
    id: uuidv4(),
    username: req.session.username,
    text,
    createdAt: new Date()
  };
  // Add the reply to the specified comment's replies array in the database
  const result = await contents.updateOne(
    {
      _id: new ObjectId(req.params.contentId),
      'comments.id': req.params.commentId
    },
    { $push: { 'comments.$.replies': reply } }
  );
  if (result.matchedCount === 0) {
    return res.status(404).json({ message: 'Comment not found' });
  }

  res.status(201).json({ reply });
});

// ----- GET ACCOUNT INFO: GET /account (login needed) -----
app.get(`/${STUDENT_ID}/account`, requireLogin, async (req, res) => {
  const user = await users.findOne(
    { username: req.session.username },
    { projection: { username: 1, bio: 1, following: 1, _id: 0 } }
  );
  // If the user is not found, return a 404 error
  if (!user) {
    return res.status(404).json({ message: 'Account not found' });
  }

  // Ensure that following is always an array, even if it's undefined in the database
  const following = user.following || [];
  const [followers, posts] = await Promise.all([
    users.find({ following: user.username }).project({ username: 1, _id: 0 }).toArray(),
    contents
      .find({ username: user.username })
      .sort({ createdAt: -1 })
      .project({ username: 1, title: 1, text: 1, media: 1, mediaType: 1, image: 1, likes: 1, comments: 1, createdAt: 1, _id: 1 })
      .toArray()
  ]);

  // Send the account info, followers, following, and posts back to the client
  res.json({
    username: user.username,
    bio: user.bio || '',
    followers: followers.map((follower) => follower.username),
    following,
    posts: posts.map((post) => {
      const likes = post.likes || [];
      return {
        ...post,
        category: post.category || categorizeRecipe(post),
        likes,
        comments: post.comments || [],
        liked: likes.includes(user.username)
      };
    })
  });
});

// ----- UPDATE ACCOUNT INFO: PATCH /account (login needed) -----
app.patch(`/${STUDENT_ID}/account`, requireLogin, async (req, res) => {
  if (typeof req.body.bio !== 'string') {
    return res.status(400).json({ message: 'Bio must be text' });
  }

  // Trim the bio and check its length
  const bio = req.body.bio.trim();
  if (bio.length > 500) {
    return res.status(400).json({ message: 'Bio must be 500 characters or fewer' });
  }

  // Update the user's bio in the database
  const result = await users.updateOne(
    { username: req.session.username },
    { $set: { bio } }
  );
  if (result.matchedCount === 0) {
    return res.status(404).json({ message: 'Account not found' });
  }

  res.json({ message: 'Profile updated', bio });
});

// ----- FOLLOW SOMEONE: POST /follow/:username (login needed) -----
app.post(`/${STUDENT_ID}/follow/:username`, requireLogin, async (req, res) => {
  const target = req.params.username;
  if (target === req.session.username) {
    return res.status(400).json({ error: 'You cannot follow yourself' });
  }
  const exists = await users.findOne({ username: target });
  if (!exists) {
    return res.status(404).json({ error: 'That user does not exist' });
  }
  // $addToSet adds the name only if it is not already in the list
  await users.updateOne({ username: req.session.username }, { $addToSet: { following: target } });
  res.json({ message: `You are now following ${target}` });
});

// ----- UNFOLLOW SOMEONE: DELETE /follow/:username (login needed) -----
app.delete(`/${STUDENT_ID}/follow/:username`, requireLogin, async (req, res) => {
  // $pull removes the name from the list
  await users.updateOne({ username: req.session.username }, { $pull: { following: req.params.username } });
  res.json({ message: `You unfollowed ${req.params.username}` });
});

// ----- MY FEED: GET /feed (login needed) -----
app.get(`/${STUDENT_ID}/feed/suggestions`, requireLogin, async (req, res) => {
  const currentUser = await users.findOne(
    { username: req.session.username },
    { projection: { username: 1, following: 1, _id: 0 } }
  );
  if (!currentUser) {
    return res.status(404).json({ message: 'Account not found' });
  }

  // Get the list of usernames that the current user is following, or an empty array if it's undefined
  const following = Array.isArray(currentUser.following) ? currentUser.following : [];
  const excludedUsernames = [currentUser.username, ...following];
  const suggestions = await users
    .find({ username: { $nin: excludedUsernames } })
    .project({ username: 1, _id: 0 })
    .sort({ username: 1 })
    .limit(6)
    .toArray();

  res.json(suggestions);
});

// ----- MY FEED: GET /feed (login needed) -----
app.get(`/${STUDENT_ID}/feed`, requireLogin, async (req, res) => {
  // Find out who I follow
  const me = await users.findOne({ username: req.session.username });
  // Only get posts written by people I follow.
  const posts = await contents
    .find({ username: { $in: me?.following || [] } })
    .sort({ createdAt: -1 })
    .toArray();
  res.json(posts.map((post) => {
    const likes = post.likes || [];
    return {
      ...post,
      category: post.category || categorizeRecipe(post),
      likes,
      comments: post.comments || [],
      liked: likes.includes(req.session.username)
    };
  }));
});

// Images are limited to 5 MB; videos can be up to 50 MB.
app.use(fileUpload({ limits: { fileSize: 50 * 1024 * 1024 } }));

const MEDIA_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/ogg': 'ogv'
};

// Let the browser see the saved pictures (the path starts with the student ID)
app.use(`/${STUDENT_ID}/uploads`, express.static(uploadsDirectory));

// ----- UPLOAD POST MEDIA: POST /upload (login needed) -----
app.post(`/${STUDENT_ID}/upload`, requireLogin, async (req, res) => {
  try {

    const file = req.files?.media || req.files?.image;
    if (!file) {
      return res.status(400).json({ error: 'Please choose an image or video' });
    }

    const extension = MEDIA_TYPES[file.mimetype];
    if (!extension) {
      return res.status(400).json({ error: 'Choose a JPG, PNG, GIF or WEBP image, or an MP4, WEBM, MOV or OGV video' });
    }
    // Check the file size based on its type
    const mediaType = file.mimetype.startsWith('video/') ? 'video' : 'image';
    const maxSize = mediaType === 'image' ? 5 * 1024 * 1024 : 50 * 1024 * 1024;
    if (file.truncated || file.size > maxSize) {
      return res.status(413).json({
        error: mediaType === 'image'
          ? 'Images must be 5 MB or smaller'
          : 'Videos must be 50 MB or smaller'
      });
    }

    // Give the file a random name so two files never clash
    const savedName = `${uuidv4()}.${extension}`;

    // Save the file in the uploads folder
    await file.mv(join(uploadsDirectory, savedName));

    res.json({ message: 'Media uploaded', filename: savedName, mediaType });
  } catch (error) {
    console.error('Media upload failed:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// 1) BAKING RECIPES (TheMealDB, only desserts)
function recipeFromMeal(meal) {
  const ingredients = [];
  for (let i = 1; i <= 20; i++) {
    const ingredient = meal[`strIngredient${i}`]?.trim();
    if (ingredient) {
      const measure = meal[`strMeasure${i}`]?.trim();
      ingredients.push(measure ? `${measure} ${ingredient}` : ingredient);
    }
  }
  // Return a simplified recipe object
  return {
    name: meal.strMeal,
    ingredients,
    instructions: meal.strInstructions,
    image: meal.strMealThumb
  };
}
// ----- BAKING RECIPES: GET /baking-recipes (login needed) -----
app.get(`/${STUDENT_ID}/baking-recipes`, async (req, res) => {
  try {
    const query = String(req.query.q || '').trim();
    if (query) {
      const result = await axios.get('https://www.themealdb.com/api/json/v1/1/search.php', {
        params: { s: query }
      });
      return res.json((result.data.meals || []).map(recipeFromMeal));
    }

    // Step 1: get the list of dessert recipes
    const list = await axios.get('https://www.themealdb.com/api/json/v1/1/filter.php', {
      params: { c: 'Dessert' }
    });

    // Step 2: keep only the first 8 so the page stays small
    const firstEight = (list.data.meals || []).slice(0, 8);

    // Step 3: for each one, ask for the full details (ingredients + steps)
    const recipes = await Promise.all(firstEight.map(async (item) => {
      const detail = await axios.get('https://www.themealdb.com/api/json/v1/1/lookup.php', {
        params: { i: item.idMeal }
      });
      return recipeFromMeal(detail.data.meals[0]);
    }));
    res.json(recipes);
  } catch (err) {
    res.status(500).json({ error: 'Could not get baking recipes' });
  }
});

// ----- MEASUREMENT CONVERSION: GET /measurements (login needed) -----
app.get(`/${STUDENT_ID}/measurements`, async (req, res) => {
  const ingredient = String(req.query.ingredient || '').trim();
  const amount = Number(req.query.amount);
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();

  // Validate the input parameters
  if (!ingredient || !Number.isFinite(amount) || amount <= 0 || !from || !to) {
    return res.status(400).json({ error: 'Enter an ingredient and a positive amount, then choose both units.' });
  }
  // Check if the Spoonacular API key is set in the environment variables
  if (!process.env.SPOONACULAR_KEY) {
    return res.status(503).json({
      error: 'Measurement conversion is not configured. Add SPOONACULAR_KEY to the .env file and restart the server.'
    });
  }

  // Call the Spoonacular API to convert the measurement
  try {
    const result = await axios.get('https://api.spoonacular.com/recipes/convert', {
      params: {
        ingredientName: ingredient,
        sourceAmount: amount,
        sourceUnit: from,
        targetUnit: to,
        apiKey: process.env.SPOONACULAR_KEY   // secret key stays on the server
      }
    });

    // Send the converted measurement back to the client
    res.json({
      answer: result.data.answer,
      targetAmount: result.data.targetAmount,
      targetUnit: result.data.targetUnit
    });
  } catch (err) {
    const status = err.response?.status;
    console.error('Measurement conversion failed:', status || err.message);
    if (status === 401 || status === 402) {
      return res.status(502).json({
        error: 'Spoonacular rejected the API key or its usage limit was reached. Check the key and account quota.'
      });
    }
    res.status(502).json({
      error: status
        ? `Spoonacular could not convert this measurement (HTTP ${status}).`
        : 'Could not reach Spoonacular. Check the connection and try again.'
    });
  }
});

// ----- BAKING HELPER: POST /baking-helper (login needed) -----
app.post(`/${STUDENT_ID}/baking-helper`, async (req, res) => {
  const question = typeof req.body?.question === 'string'
    ? req.body.question.trim().slice(0, 300)
    : '';
    // Validate the question input
  if (!question) {
    return res.status(400).json({ error: 'Please type a question' });
  }
  // Check if the Google Gemini API key is set in the environment variables
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'Baking Helper is not configured. Add GEMINI_API_KEY to the .env file and restart the server.'
    });
  }

  // Send the question to Google Gemini API and get a response
  try {
    const result = await axios.post(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',
      {
        systemInstruction: {
          parts: [{ text: 'You are a friendly baking helper  and that is only for pastries and cakes. Give short, simple answers about baking only.' }]
        },
        contents: [{ parts: [{ text: question }] }],
        generationConfig: { maxOutputTokens: 300 }
      },
      {
        headers: {
          'x-goog-api-key': process.env.GEMINI_API_KEY
        }
      }
    );

    // Join the text parts of the reply into one answer
    const answer = (result.data.candidates?.[0]?.content?.parts || [])
      .filter((part) => typeof part.text === 'string')
      .map((part) => part.text)
      .join('\n')
      .trim();

    // If the AI returned no text, send an error response
    if (!answer) {
      console.error('Google AI Studio returned no text from the baking helper.');
      return res.status(502).json({
        error: 'Google AI Studio returned no text response. Please try rephrasing your question.'
      });
    }

    // Send the answer back to the client
    res.json({ answer });
  } catch (err) {
    const status = err.response?.status;
    console.error('Google AI Studio baking helper request failed:', status || err.message);
    const message = {
      401: 'Google AI Studio rejected the API key or project access.',
      403: 'Google AI Studio rejected the API key or project access.',
      429: 'Google AI Studio rate limit or usage quota was reached.',
      503: 'Google AI Studio is temporarily unavailable or experiencing high demand.'
    }[status] || 'Google AI Studio is not available right now.';
    res.status(502).json({
      error: `${message}${status ? ` (HTTP ${status})` : ''} Please check the AI Studio key and project quota, then try again.`
    });
  }
});

// ----- BAKING IDEAS: POST /bake-ideas (login needed) -----
app.post(`/${STUDENT_ID}/bake-ideas`, async (req, res) => {
  // Get the ingredients the user typed, and keep them short
  const ingredients = typeof req.body?.ingredients === 'string'
    ? req.body.ingredients.trim().slice(0, 300)
    : '';
  if (!ingredients) {
    return res.status(400).json({ error: 'Please type the ingredients you have' });
  }
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'Bake ideas are not configured. Add GEMINI_API_KEY to the .env file and restart the server.'
    });
  }

  // Send the ingredients to Google Gemini API and get baking ideas
  try {
    // Axios sends the ingredients to the AI
    const result = await axios.post(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',
      {
        systemInstruction: {
          parts: [{ text: 'You are a baking recipe adviser. The user lists baking ingredients they have. Suggest two simple things they can bake and that is only pastries and cakes using mostly those ingredients. For each one give a name, any extra ingredients needed, and 3 short steps. Use plain text only, no asterisks or markdown.' }]
        },
        contents: [{ parts: [{ text: `Ingredients I have: ${ingredients}` }] }],
        generationConfig: { maxOutputTokens: 600 }
      },
      { headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY } }
    );

    // Join the text parts of the reply into one answer
    const answer = (result.data.candidates?.[0]?.content?.parts || [])
      .filter((part) => typeof part.text === 'string')
      .map((part) => part.text)
      .join('\n')
      .trim();

    // If the AI returned no text, send an error response
    if (!answer) {
      return res.status(502).json({ error: 'The AI returned no ideas. Please try again.' });
    }
    res.json({ answer });
  } catch (err) {
    console.error('Bake ideas request failed:', err.response?.status || err.message);
    res.status(502).json({ error: 'Bake ideas are not available right now. Please try again.' });
  }
});

// ----- START THE SERVER -----
app.listen(PORT, () => console.log(`Running at http://localhost:${PORT}`));