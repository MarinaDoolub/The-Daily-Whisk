# The Daily Whisk
**University coursework | Year 2, Semester 1 (2026) | CST2120 Coursework 2**

A social networking website for people who love baking. Individual project.

## Features
- Register and log in
- Share posts and comment
- Follow and unfollow users
- Personal feed and search
- AI Baking Helper and bake ideas (Google Gemini)
- Measurement converter (Spoonacular)

## Built with
HTML, CSS, JavaScript, Node.js, Express and MongoDB

## How to run
1. Install Node.js and MongoDB, then start MongoDB.
2. Install the packages:
   ```
   npm install
   ```
3. Create a folder called `uploads` for pictures and videos.
4. Create a `.env` file with your own keys:
   ```
   GEMINI_API_KEY=your_key_here
   SPOONACULAR_KEY=your_key_here
   ```
5. Start the server:
   ```
   node --env-file=.env server.mjs
   ```
6. Open the local address for the site in your browser.
