const express = require('express');
const youtubedl = require('youtube-dl-exec');
const path = require('path');

const app = express();
const port = 3001;

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Simple URL validation for YouTube
function isValidYouTubeUrl(url) {
    const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+$/;
    return youtubeRegex.test(url);
}

// Serve the main HTML file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Endpoint to get video info and formats
app.post('/info', async (req, res) => {
    const { url } = req.body;

    if (!url || !isValidYouTubeUrl(url)) {
        return res.status(400).json({ error: 'Please enter a valid YouTube URL.' });
    }

    try {
        const result = await youtubedl(url, {
            dumpSingleJson: true,
            noCheckCertificates: true,
            noWarnings: true
        });

        // Filter for combined video+audio formats, sorted by quality (best first)
        const combinedFormats = result.formats
            .filter(f => f.vcodec !== 'none' && f.acodec !== 'none')
            .sort((a, b) => (b.height || 0) - (a.height || 0))
            .map(f => ({
                itag: f.format_id,
                quality: f.qualityLabel || f.resolution || f.format_note || 'Unknown',
                container: f.ext,
                url: f.url
            }))
            .slice(0, 5);

        const videoDetails = {
            title: result.title,
            author: result.uploader || result.channel || 'Unknown',
            lengthSeconds: result.duration,
            thumbnail: result.thumbnail,
            formats: combinedFormats
        };

        res.json(videoDetails);

    } catch (error) {
        console.error('Error fetching video info:', error.message);
        res.status(500).json({ error: 'Failed to get video information. The video might be private, age-restricted, or removed.' });
    }
});

// Endpoint to download video directly
app.get('/download', async (req, res) => {
    const { url, itag } = req.query;

    if (!url || !isValidYouTubeUrl(url)) {
        return res.status(400).json({ error: 'Please enter a valid YouTube URL.' });
    }

    try {
        // Get video info for the title
        const info = await youtubedl(url, {
            dumpSingleJson: true,
            noCheckCertificates: true,
            noWarnings: true
        });

        const title = info.title.replace(/[^a-z0-9]/gi, '_').toLowerCase();

        res.header('Content-Disposition', `attachment; filename="${title}.mp4"`);

        // Stream the download with better format selection
        const downloadProcess = youtubedl.exec(url, {
            format: itag || 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
            noCheckCertificates: true,
            noWarnings: true,
            output: '-'
        });

        downloadProcess.stdout.pipe(res);

        downloadProcess.stderr.on('data', (data) => {
            console.log('yt-dlp:', data.toString());
        });

        downloadProcess.on('error', (error) => {
            console.error('Download process error:', error);
            if (!res.headersSent) {
                res.status(500).json({ error: 'Download failed.' });
            }
        });

        downloadProcess.on('exit', (code) => {
            if (code !== 0 && !res.headersSent) {
                res.status(500).json({ error: 'Download failed.' });
            }
        });

    } catch (error) {
        console.error('Error downloading video:', error.message);
        res.status(500).json({ error: 'Failed to download video.' });
    }
});

app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
});
