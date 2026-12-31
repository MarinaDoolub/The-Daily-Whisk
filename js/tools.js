// tools script
// This script provides utility functions for the platform, including measurement conversion, recipe search, and baking helper features.
const measureResult = document.getElementById('measureResult');
const recipeList = document.getElementById('recipeList');
const recipeMessage = document.getElementById('recipe-message');
const helperAnswer = document.getElementById('helperAnswer');
const bakeIdeasAnswer = document.getElementById('bakeIdeasAnswer');

// Function to ask the baking helper a question
const askBakingHelper = async () => {
  const question = document.getElementById('helperQuestion').value.trim();
  if (!question) {
    helperAnswer.textContent = 'Please type a question.';
    return;
  }

  // Disable the button and show a thinking message while waiting for the response
  helperAnswer.textContent = 'Thinking...';

  // Send the question to the server and handle the response
  try {
    const response = await fetch('/M01085595/baking-helper', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question })
    });
    const data = await response.json();
    // Handle the response from the server for the baking helper
    if (!response.ok) {
      throw new Error(data.error || 'The baking helper is not available right now.');
    }
    helperAnswer.textContent = data.answer;
  } catch (error) {
    console.error('Baking helper request failed:', error);
    helperAnswer.textContent = error.message || 'Could not connect to the server. Please try again.';
  }
};

// Function to get baking ideas based on the ingredients provided by the user
const getBakeIdeas = async () => {
  const ingredients = document.getElementById('bakeIdeasInput').value.trim();
  const button = document.getElementById('bake-ideas-button');
  if (!ingredients) {
    bakeIdeasAnswer.textContent = 'Please type the ingredients you have.';
    return;
  }

  // Disable the button and show a thinking message while waiting for the response
  button.disabled = true;
  bakeIdeasAnswer.textContent = 'Thinking...';

  // Send the ingredients to the server and handle the response
  try {
    const response = await fetch('/M01085595/bake-ideas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ingredients })
    });
    const data = await response.json();
    // Handle the response from the server for baking ideas
    if (!response.ok) {
      throw new Error(data.error || 'Bake ideas are not available right now.');
    }
    bakeIdeasAnswer.textContent = data.answer;
  } catch (error) {
    console.error('Bake ideas request failed:', error);
    bakeIdeasAnswer.textContent = error.message || 'Could not connect to the server. Please try again.';
  } finally {
    button.disabled = false;
  }
};

// Function to convert measurements based on the ingredient, amount, and units provided by the user
const convertMeasurement = async () => {
  const ingredient = document.getElementById('ingredient').value.trim();
  const amount = document.getElementById('amount').value;
  if (!ingredient || !amount || Number(amount) <= 0) {
    measureResult.textContent = 'Enter an ingredient and a positive amount.';
    return;
  }

  // Prepare the query parameters for the measurement conversion request
  const params = new URLSearchParams({
    ingredient,
    amount,
    from: document.getElementById('fromUnit').value,
    to: document.getElementById('toUnit').value
  });

  // Show a converting message while waiting for the response
  measureResult.textContent = 'Converting...';

  try {
    const response = await fetch(`/M01085595/measurements?${params}`);
    const data = await response.json();
    if (!response.ok) {
      measureResult.textContent = data.error || 'Could not convert the measurement.';
      return;
    }
    measureResult.textContent = data.answer;
  } catch (error) {
    console.error('Measurement conversion failed:', error);
    measureResult.textContent = 'Could not connect to the server. Please try again.';
  }
};

// Function to load recipes based on the search query provided by the user
const loadRecipes = async (query) => {
  recipeList.replaceChildren();
  recipeMessage.textContent = 'Searching recipes...';

  // If the search query is empty, display a message and return
  try {
    const params = new URLSearchParams({ q: query });
    const response = await fetch(`/M01085595/baking-recipes?${params}`);
    const recipes = await response.json();
    if (!response.ok) {
      throw new Error(recipes.error || 'Could not load recipes.');
    }

    // Handle the response from the server for recipe search
    if (recipes.length === 0) {
      recipeMessage.textContent = 'No recipes found. Try another name.';
      return;
    }

    recipeMessage.textContent = '';
    for (const recipe of recipes) {
      const card = document.createElement('article');
      card.className = 'recipe-result-card';
      const heading = document.createElement('h3');
      heading.textContent = recipe.name;

      // Create and append the image, ingredients, and instructions for each recipe
      const image = document.createElement('img');
      image.src = recipe.image;
      image.alt = recipe.name;
      image.width = 150;

      const ingredients = document.createElement('p');
      ingredients.textContent = `Ingredients: ${recipe.ingredients.join(', ')}`;

      const instructions = document.createElement('p');
      instructions.textContent = recipe.instructions;

      card.append(heading, image, ingredients, instructions);
      recipeList.appendChild(card);
    }
  } catch (error) {
    console.error('Recipe request failed:', error);
    recipeMessage.textContent = 'Could not search recipes. Please try again.';
  }
};

// Add event listeners for the measurement conversion, recipe search, baking helper, and bake ideas buttons
document.getElementById('convert-button')
  .addEventListener('click', convertMeasurement);
document.getElementById('recipe-search-form').addEventListener('submit', (event) => {
  event.preventDefault();
  loadRecipes(document.getElementById('recipe-query').value.trim());
});
// Add event listeners for the baking helper and bake ideas buttons
document.getElementById('baking-helper-button')
  .addEventListener('click', askBakingHelper);
document.getElementById('bake-ideas-button')
  .addEventListener('click', getBakeIdeas);
