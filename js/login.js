// login script
// This script handles the login form submission and communicates with the server to authenticate the user.
const loginButton = document.getElementById('login-button');
const loginForm = document.getElementById('login-form');
const loginMessage = document.getElementById('login-message');

// Event listener for the login form submission
loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  loginButton.disabled = true;
  loginMessage.textContent = '';
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;

  // Validate that both username and password fields are filled
  if (!username || !password) {
    loginMessage.textContent = 'Please fill in both fields.';
    loginButton.disabled = false;
    return;
  }
  // Send a POST request to the server with the login credentials
  try {
    const response = await fetch('/M01085595/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await response.json();

    // Check if the response from the server indicates a successful login
    if (!response.ok) {
      loginMessage.textContent = data.message || 'Login failed. Please try again.';
      return;
    }

    // If login is successful, update the navigation and show the contents page
    loginMessage.textContent = 'Login successful!';
    updateNav(true);
    showPage('contents');
    // Optionally, you can also fetch and display the user's account information here
  } catch (error) {
    console.error('Login request failed:', error);
    loginMessage.textContent = 'Could not connect to the server. Please try again.';
  } finally {
    loginButton.disabled = false;
  }
});
