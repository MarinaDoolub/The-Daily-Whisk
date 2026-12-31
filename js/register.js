// Register script
// This script handles the registration process for new users.
const registerButton = document.getElementById('register-button');
const registerMessage = document.getElementById('register-message');

// Event listener for the register button click event
registerButton.addEventListener('click', async () => {
  const username = document.getElementById('register-username').value.trim();
  const password = document.getElementById('register-password').value;
  const confirmPassword = document.getElementById('confirm-password').value;
  const email = document.getElementById('register-email').value.trim();
  const bio = document.getElementById('register-bio').value.trim();
  const age = document.getElementById('age').value;

  // Validate input fields
  if (!username || !password || !email || !age) {
    registerMessage.textContent = 'Please fill in all required fields.';
    return;
  }
  // Validate password strength
  if (
    password.length < 8 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    registerMessage.textContent = 'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number.';
    return;
  }

  // Validate password confirmation
  if (password !== confirmPassword) {
    registerMessage.textContent = 'Your passwords do not match.';
    return;
  }

  // Validate age
  try {
    const response = await fetch('/M01085595/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, confirmPassword, email, bio, age })
    });
    const data = await response.json();

    // Display the appropriate message based on the response
    registerMessage.textContent = response.ok
      ? 'Registration successful! You can now log in.'
      : data.message || 'Registration failed. Please try again.';

    // Clear the password fields if registration was successful
    if (response.ok) {
      document.getElementById('register-password').value = '';
      document.getElementById('confirm-password').value = '';
    }
    // Clear the message after 5 seconds
  } catch (error) {
    console.error('Registration request failed:', error);
    registerMessage.textContent = 'Could not connect to the server. Please try again.';
  }
});
