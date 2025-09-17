document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('botForm');
    const generateBtn = document.getElementById('generateBtn');
    const buttonText = document.getElementById('buttonText');
    const loadingSpinner = document.getElementById('loadingSpinner');
    const resultsSection = document.getElementById('results');
    const generatedCode = document.getElementById('generatedCode');
    const copyBtn = document.getElementById('copyBtn');
    const downloadBtn = document.getElementById('downloadBtn');
    const setupInstructions = document.getElementById('setupInstructions');

    let currentBotData = null;

    // Platform-specific setup instructions
    const setupTemplates = {
        discord: [
            'Create a Discord application at <a href="https://discord.com/developers/applications" target="_blank" class="text-blue-400 hover:underline">Discord Developer Portal</a>',
            'Create a bot user and copy the bot token',
            'Invite your bot to a server using the OAuth2 URL generator',
            'Add your bot token to the .env file'
        ],
        telegram: [
            'Message <a href="https://t.me/BotFather" target="_blank" class="text-blue-400 hover:underline">@BotFather</a> on Telegram',
            'Create a new bot with /newbot command',
            'Copy the bot token provided by BotFather',
            'Add your bot token to the .env file'
        ],
        whop: [
            'Sign up at <a href="https://whop.com" target="_blank" class="text-blue-400 hover:underline">Whop.com</a>',
            'Navigate to your developer dashboard',
            'Create a new application and get your API key',
            'Add your API key to the .env file'
        ]
    };

    // Form submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const formData = new FormData(form);
        const prompt = formData.get('prompt');
        const platform = formData.get('platform');

        if (!prompt || !platform) {
            alert('Please fill in all fields');
            return;
        }

        // Show loading state
        setLoadingState(true);

        try {
            const response = await fetch('/generate-bot', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ prompt, platform }),
            });

            const data = await response.json();

            if (data.success) {
                currentBotData = data.bot;
                displayResults(data.bot);
                showToast('Bot generated successfully! 🎉', 'success');
            } else {
                showToast(data.error || 'Failed to generate bot', 'error');
            }
        } catch (error) {
            console.error('Error:', error);
            showToast('Network error. Please try again.', 'error');
        } finally {
            setLoadingState(false);
        }
    });

    // Copy code functionality
    copyBtn.addEventListener('click', async () => {
        if (currentBotData) {
            try {
                await navigator.clipboard.writeText(currentBotData.code);
                showToast('Code copied to clipboard! 📋', 'success');
            } catch (err) {
                // Fallback for older browsers
                const textArea = document.createElement('textarea');
                textArea.value = currentBotData.code;
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
                showToast('Code copied to clipboard! 📋', 'success');
            }
        }
    });

    // Download functionality
    downloadBtn.addEventListener('click', async () => {
        if (currentBotData) {
            try {
                const response = await fetch('/download-bot', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(currentBotData),
                });

                if (response.ok) {
                    const blob = await response.blob();
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.style.display = 'none';
                    a.href = url;
                    a.download = `${currentBotData.platform}-bot.zip`;
                    document.body.appendChild(a);
                    a.click();
                    window.URL.revokeObjectURL(url);
                    document.body.removeChild(a);
                    showToast('Bot downloaded successfully! 📦', 'success');
                } else {
                    showToast('Failed to download bot', 'error');
                }
            } catch (error) {
                console.error('Download error:', error);
                showToast('Download failed. Please try again.', 'error');
            }
        }
    });

    function setLoadingState(loading) {
        generateBtn.disabled = loading;
        if (loading) {
            buttonText.textContent = 'Generating...';
            loadingSpinner.classList.remove('hidden');
        } else {
            buttonText.textContent = '✨ Generate Bot Code';
            loadingSpinner.classList.add('hidden');
        }
    }

    function displayResults(botData) {
        generatedCode.textContent = botData.code;
        
        // Generate setup instructions
        const instructions = setupTemplates[botData.platform] || [];
        setupInstructions.innerHTML = instructions
            .map((instruction, index) => `
                <div class="step">
                    <span class="step-number">${index + 1}</span>
                    <div>
                        <p>${instruction}</p>
                    </div>
                </div>
            `).join('');

        resultsSection.classList.remove('hidden');
        resultsSection.classList.add('animate-fade-in');
        resultsSection.scrollIntoView({ behavior: 'smooth' });

        // Highlight code syntax
        if (window.Prism) {
            Prism.highlightElement(generatedCode);
        }
    }

    function showToast(message, type = 'info') {
        // Create toast element
        const toast = document.createElement('div');
        toast.className = `fixed top-4 right-4 p-4 rounded-lg shadow-lg z-50 transition-all duration-300 transform translate-x-full`;
        
        if (type === 'success') {
            toast.className += ' bg-green-600 text-white';
        } else if (type === 'error') {
            toast.className += ' bg-red-600 text-white';
        } else {
            toast.className += ' bg-blue-600 text-white';
        }
        
        toast.textContent = message;
        document.body.appendChild(toast);

        // Animate in
        setTimeout(() => {
            toast.classList.remove('translate-x-full');
        }, 100);

        // Animate out and remove
        setTimeout(() => {
            toast.classList.add('translate-x-full');
            setTimeout(() => {
                document.body.removeChild(toast);
            }, 300);
        }, 3000);
    }

    // Platform selection animations
    const platformInputs = document.querySelectorAll('input[name="platform"]');
    platformInputs.forEach(input => {
        input.addEventListener('change', () => {
            // Add selection animation
            const label = input.nextElementSibling;
            label.style.transform = 'scale(1.05)';
            setTimeout(() => {
                label.style.transform = '';
            }, 200);
        });
    });

    // Form validation
    const promptInput = document.getElementById('prompt');
    promptInput.addEventListener('input', (e) => {
        const value = e.target.value.trim();
        if (value.length < 10) {
            e.target.style.borderColor = 'rgba(239, 68, 68, 0.5)';
        } else {
            e.target.style.borderColor = 'rgba(34, 197, 94, 0.5)';
        }
    });
});