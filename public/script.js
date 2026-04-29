let currentVideoUrl = '';

document.getElementById('video-form').addEventListener('submit', async (event) => {
    event.preventDefault();

    const youtubeUrl = document.getElementById('youtube-url').value;
    const videoContainer = document.getElementById('video-container');
    const button = event.target.querySelector('button');

    button.disabled = true;
    button.textContent = 'Getting Video Info...';
    videoContainer.innerHTML = '<p class="loading">Loading...</p>';
    currentVideoUrl = youtubeUrl;

    try {
        const response = await fetch('/info', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url: youtubeUrl }),
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Something went wrong');
        }

        const data = await response.json();
        
        // Format duration
        const minutes = Math.floor(data.lengthSeconds / 60);
        const seconds = data.lengthSeconds % 60;
        const duration = `${minutes}:${seconds.toString().padStart(2, '0')}`;

        // Build download buttons for available formats
        const formatButtons = data.formats.map(f => `
            <a href="/download?url=${encodeURIComponent(youtubeUrl)}&itag=${f.itag}" class="download-btn" download>
                Download ${f.quality} (${f.container})
            </a>
        `).join('');

        videoContainer.innerHTML = `
            <div class="video-info">
                <img src="${data.thumbnail}" alt="${data.title}" class="thumbnail">
                <h2>${data.title}</h2>
                <p class="meta">By ${data.author} • ${duration}</p>
                <div class="download-options">
                    <h3>Download Options:</h3>
                    ${formatButtons}
                </div>
            </div>
        `;

    } catch (error) {
        videoContainer.innerHTML = `<p class="error">${error.message}</p>`;
    } finally {
        button.disabled = false;
        button.textContent = 'Get Video';
    }
});
