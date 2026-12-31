// search script
// This script handles the search functionality for users and posts on the platform.
const searchButton = document.getElementById('search-button');
const searchInput = document.getElementById('search-input');
const userResultsList = document.getElementById('user-results-list');
const usersMessage = document.getElementById('users-message');
const resultsList = document.getElementById('results-list');
const resultsMessage = document.getElementById('results-message');
const isLoggedIn = () => !document.getElementById('logout-button').classList.contains('hidden');

// Function to create a user result card
const makeUserResult = (user) => {
  const card = document.createElement('article');
  card.className = 'user-result-card';

  // Create and append the user's profile picture
  const name = document.createElement('h4');
  name.textContent = user.username;
  card.appendChild(name);

  // Create and append the user's profile picture
  if (user.isSelf) {
    const label = document.createElement('p');
    label.textContent = 'This is you';
    card.appendChild(label);
    return card;
  }

  // If the user is not logged in, show a message prompting them to log in
  if (!isLoggedIn()) {
    const label = document.createElement('p');
    label.textContent = 'Log in to follow';
    card.appendChild(label);
    return card;
  }

  // Create and append the follow/unfollow button
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'social-action';
  button.textContent = user.followed ? 'Unfollow' : 'Follow';
  button.addEventListener('click', async () => {
    button.disabled = true;
    usersMessage.textContent = '';

    // Send a follow/unfollow request to the server
    try {
      const response = await fetch(`/M01085595/follow/${encodeURIComponent(user.username)}`, {
        method: user.followed ? 'DELETE' : 'POST'
      });
      const data = await response.json();

      // Handle the response from the server
      if (!response.ok) {
        usersMessage.textContent = data.message || data.error || 'Could not update your following list.';
        return;
      }

      // Update the user's followed status and button text
      user.followed = !user.followed;
      button.textContent = user.followed ? 'Unfollow' : 'Follow';
      document.dispatchEvent(new Event('account:refresh'));
    } catch (error) {
      console.error('Follow request failed:', error);
      usersMessage.textContent = 'Could not connect to the server. Please try again.';
    } finally {
      button.disabled = false;
    }
  });
  card.appendChild(button);
  return card;
};

// Function to run the search for users and posts
const runSearch = async () => {
  const query = searchInput.value.trim();
  const encodedQuery = encodeURIComponent(query);
  userResultsList.replaceChildren();
  resultsList.replaceChildren();
  usersMessage.textContent = 'Searching for people...';
  resultsMessage.textContent = 'Searching posts...';
  showPage('results');

  // If the search query is empty, display a message and return
  try {
    const [usersResponse, postsResponse] = await Promise.all([
      fetch(`/M01085595/users?q=${encodedQuery}`),
      fetch(`/M01085595/contents?q=${encodedQuery}`)
    ]);
    // Parse the JSON responses from both requests
    const [users, posts] = await Promise.all([
      usersResponse.json(),
      postsResponse.json()
    ]);

    //  Handle the responses for users and posts
    if (usersResponse.ok) {
      usersMessage.textContent = users.length === 0 ? 'No users found.' : '';
      users.forEach((user) => userResultsList.appendChild(makeUserResult(user)));
    } else {
      usersMessage.textContent = users.message || 'Could not search users.';
    }

    // Handle the response for posts
    if (postsResponse.ok) {
      resultsMessage.textContent = posts.length === 0 ? 'No posts found.' : '';
      posts.forEach((post) => resultsList.appendChild(renderSocialPost(post, resultsMessage)));
    } else {
      resultsMessage.textContent = posts.message || 'Could not search posts.';
    }

    // If the user is not logged in, display a message prompting them to log in
  } catch (error) {
    console.error('Search request failed:', error);
    usersMessage.textContent = 'Could not connect to the server. Please try again.';
    resultsMessage.textContent = 'Could not connect to the server. Please try again.';
  }
};

// Add event listeners for the search button and the Enter key in the search input
searchButton.addEventListener('click', runSearch);
searchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    runSearch();
  }
});
