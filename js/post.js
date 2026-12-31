// post script
// This script handles the post submission process, including uploading media and sending the post data to the server.
const postButton = document.getElementById('post-button');
const postMessage = document.getElementById('post-message');

// Event listener for the post button click event
postButton.addEventListener('click', async () => {
  const title = document.getElementById('post-title').value.trim();
  const text = document.getElementById('post-text').value.trim();
  const mediaFile = document.getElementById('post-media').files[0];

  // Validate that both title and text are provided
  if (!title || !text) {
    postMessage.textContent = 'Please enter a title and recipe or story.';
    return;
  }

  // Disable the post button and show a message indicating that the post is being shared
  postButton.disabled = true;
  postMessage.textContent = 'Sharing your post...';

  // Attempt to upload media (if provided) and submit the post data to the server
  try {
    let mediaName = null;
    let mediaType = null;

    // If a media file is provided, upload it to the server
    if (mediaFile) {
      const formData = new FormData();
      formData.append('media', mediaFile);
      const uploadResponse = await fetch('/M01085595/upload', {
        method: 'POST',
        body: formData
      });
      const uploadData = await uploadResponse.json();

      // Check if the media upload was successful
      if (!uploadResponse.ok) {
        postMessage.textContent = uploadData.error || 'Could not upload the media.';
        return;
      }

      mediaName = uploadData.filename;
      mediaType = uploadData.mediaType;
    }

    // Submit the post data to the server
    const response = await fetch('/M01085595/contents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, text, media: mediaName, mediaType })
    });
    const data = await response.json();

    // Check if the post submission was successful
    if (!response.ok) {
      postMessage.textContent = data.error || data.message || 'Could not share your post.';
      return;
    }

    // If successful, clear the input fields and refresh relevant sections of the page
    postMessage.textContent = 'Your post has been shared.';
    document.getElementById('post-title').value = '';
    document.getElementById('post-text').value = '';
    document.getElementById('post-media').value = '';
    document.dispatchEvent(new Event('account:refresh'));
    document.dispatchEvent(new Event('contents:refresh'));
    document.dispatchEvent(new Event('feed:refresh'));
    // Optionally, you can redirect the user to the feed page after posting
  } catch (error) {
    console.error('Post request failed:', error);
    postMessage.textContent = 'Could not connect to the server. Please try again.';
  } finally {
    postButton.disabled = false;
  }
});
