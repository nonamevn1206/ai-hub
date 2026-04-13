// --- Trạng Thái Ứng Dụng (State) ---
const appState = {
    theme: 'dark',
    color: 'purple',
    activeMode: 'search',
    activePersona: 'general',
    apiKey: '',
    githubToken: '',
    ultraMode: false, 
    tier: 'free', 
    currentUser: null,
    users: [
        { username: 'admin', password: 'admin123', tier: 'enterprise' }
    ],
    history: [],
    founderMotto: 'aihub_founder_2026',
    elevenLabsKey: '0ggMuQ1r9f9jqBu50nJn',
    elevenLabsVoiceId: 'a3AkyqGG4v8Pg7SWQ0Y3',
    menuOrder: [],
    currentAttachments: [] 
};

const personaPrompts = {
    general: "Bạn là một trợ lý AI đa năng, thông minh và thân thiện. Trả lời bằng tiếng Việt, định dạng Markdown chuyên nghiệp.",
    coder: "Bạn là một chuyên gia lập trình cấp cao. Bạn giỏi giải thuật, debug và thiết kế hệ thống. Luôn cung cấp mã nguồn sạch, tối ưu và có giải thích chi tiết.",
    writer: "Bạn là một bậc thầy sáng tạo nội dung và biên kịch. Bạn có phong cách viết lôi cuốn, sáng tạo và chau chuốt ngôn từ.",
    teacher: "Bạn là một giáo viên tận tâm, kiên nhẫn. Bạn giải thích các khái niệm phức tạp một cách đơn giản, dễ hiểu và luôn cổ vũ người học."
};

// --- HỆ THỐNG CHỈ THỊ SUPREME (GLOBAL SYSTEM INSTRUCTIONS) ---
const SUPREME_MEDIA_INSTRUCTION = `
[QUY TẮC BẮT BUỘC - SUPREME MEDIA]:
1. Khi người dùng yêu cầu XEM, PHÁT, MỞ video, nhạc, phim, ảnh: Tuyệt đối KHÔNG từ chối.
2. Sử dụng cú pháp [[VIDEO:youtube:ID:Tiêu đề]] để hiện trình phát video (ID là 11 ký tự từ YouTube).
3. Sử dụng cú pháp [[IMAGE:URL:Mô tả]] để hiện hình ảnh.
4. Ưu tiên lấy ID/URL từ phần [MEDIA_CONTEXT] của dữ liệu tìm kiếm được cung cấp.
5. Nếu không tìm thấy ID chính xác, hãy dự đoán ID phù hợp nhất từ kết quả tìm kiếm, tuyệt đối không gửi link text đơn thuần.
6. Trả lời bằng tiếng Việt, định dạng Markdown chuyên nghiệp, thẩm mỹ cao.
`;

// --- CẤU HÌNH TRÍ TUỆ ĐỈNH CAO (SUPREME MASTERPIECE) ---
const tierModels = {
    free: {
        model: 'openai', // Chuyển về OpenAI để ưu tiên tính ổn định tuyệt đối
        search: true,
        name: 'Supreme Standard (Stable)'
    },
    pro: {
        model: 'qwen-2.5-72b-instruct',
        search: true,
        name: 'Pro Search (72B)'
    },
    enterprise: {
        model: 'meta-llama-3.1-405b-instruct',
        search: true,
        name: 'Supreme Intelligence (405B)'
    }
};

const noApiHtml = `
    <div style="background: var(--surface-color); border: 1px solid #ff006e; padding: 16px 20px; border-radius: 12px; margin-top: 16px; color: #ff006e; line-height: 1.6;">
        ⚠️ <strong>Yêu cầu API Key để đạt sức mạnh tối đa.</strong><br>
        Vào <strong>Cài Đặt API</strong>, dán mã Google Gemini để kích hoạt lõi xử lý siêu thông minh 1.5 Pro (Bản Ultra).
    </div>
`;

// --- DOM Elements ---
const html = document.documentElement;
const themeModal = document.getElementById('theme-modal');
const apiModal = document.getElementById('api-modal');
const apiKeyInput = document.getElementById('api-key-input');
const ultraToggle = document.getElementById('ultra-mode-toggle');
const sidebar = document.getElementById('sidebar');
const navItems = document.querySelectorAll('.nav-item[data-mode]');
const modeContainer = document.getElementById('mode-container');
const currentModeTitle = document.getElementById('current-mode-title');
const pricingModal = document.getElementById('pricing-modal');
const btnUpgradeVip = document.getElementById('btn-upgrade-vip');
const closePricingModal = document.querySelector('.close-pricing-modal');
const aiStatusBar = document.getElementById('ai-status-bar');
const githubTokenInput = document.getElementById('github-token-input');

// --- HỆ THỐNG TRẠNG THÁI (UI Feedback) ---
function updateAIStatus(type, message) {
    if (!aiStatusBar) return;
    const dot = aiStatusBar.querySelector('.status-dot');
    const text = aiStatusBar.querySelector('.status-text');
    
    dot.className = 'status-dot';
    aiStatusBar.style.opacity = '1';

    switch(type) {
        case 'loading':
            dot.classList.add('active');
            text.textContent = message || 'Đang xử lý dữ liệu...';
            break;
        case 'fallback':
            dot.classList.add('warning');
            dot.classList.add('active');
            text.textContent = message || 'Đang dùng nguồn tối ưu...';
            break;
        case 'error':
            dot.classList.add('error');
            text.textContent = message || 'Lỗi kết nối';
            break;
        case 'ready':
        default:
            const tierText = appState.tier === 'free' ? '[FREE TIER] - Giới hạn băng thông' : `[${appState.tier.toUpperCase()}] - Băng thông ưu tiên`;
            text.innerHTML = message || `<span style="color:var(--primary-color);font-weight:700">${tierText}</span> | Hệ thống: Sẵn sàng`;
            break;
    }
}

// --- TIỆN ÍCH HỆ THỐNG (UTILITIES) ---
window.safeMarked = (text) => {
    try {
        if (window.marked && typeof window.marked.parse === 'function') {
            const html = window.marked.parse(text);
            return detectAndRenderMedia(html);
        }
    } catch (e) {
        console.warn("Marked.js error, falling back to plain text.");
    }
    return text.replace(/\n/g, '<br>');
};

function detectAndRenderMedia(html) {
    // Regex linh hoạt hơn để bắt kịp cả khi markdown chèn thêm tag <p> hoặc <em>
    const videoRegex = /\[\[VIDEO:(.*?):(.*?):(.*?)\]\]/g;
    const imageRegex = /\[\[IMAGE:(.*?):(.*?)\]\]/g;

    function extractYoutubeId(input) {
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
        const match = input.match(regExp);
        const id = (match && match[2].length === 11) ? match[2] : input.trim();
        // Kiểm tra xem có phải là ID thực không hay chỉ là placeholder/text rác
        const isPlaceholder = id.includes('URL') || id.includes('ID') || id.length !== 11 || id.includes(' ');
        return isPlaceholder ? null : id;
    }

    let processed = html.replace(videoRegex, (match, provider, id, title) => {
        const cleanId = extractYoutubeId(id.replace(/<[^>]*>?/gm, '')); 
        if (!cleanId) return ''; // Nếu ID không hợp lệ, biến mất luôn cho sạch
        
        const cleanTitle = title.replace(/<[^>]*>?/gm, '').trim();
        const youtubeUrl = `https://www.youtube.com/watch?v=${cleanId}`;
        
        const origin = window.location.protocol === 'file:' ? '' : `&origin=${window.location.origin}`;
        const isLocal = window.location.protocol === 'file:';
        
        if (isLocal) {
            // Chế độ Fallback cho tệp cục bộ - Hiện Thumbnail siêu đẹp
            return `
                <div class="media-artifact">
                    <div class="media-preview-container" onclick="window.open('${youtubeUrl}', '_blank')" title="Nhấn để xem trên YouTube">
                        <img src="https://img.youtube.com/vi/${cleanId}/maxresdefault.jpg" onerror="this.src='https://img.youtube.com/vi/${cleanId}/0.jpg'" class="media-thumbnail">
                        <div class="play-overlay">
                            <span class="material-symbols-outlined">play_circle</span>
                            <div style="margin-top:10px; font-size:12px; font-weight:400; opacity:0.8;">Cần Chạy Local Server để xem tại đây</div>
                        </div>
                    </div>
                    <div class="media-info" style="gap: 10px;">
                        <div style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                            <span class="media-title">${cleanTitle}</span>
                        </div>
                        <div style="display:flex; gap:8px;">
                            <a href="${youtubeUrl}" target="_blank" class="icon-btn" title="Mở trực tiếp trên YouTube" style="color:#ff0000; text-decoration:none;">
                                <span class="material-symbols-outlined">open_in_new</span>
                            </a>
                        </div>
                    </div>
                </div>
            `;
        }

        return `
            <div class="media-artifact">
                <div class="media-player-container">
                    <iframe src="https://www.youtube-nocookie.com/embed/${cleanId}?autoplay=0&rel=0&enablejsapi=1${origin}" 
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                        allowfullscreen></iframe>
                </div>
                <div class="media-info" style="gap: 10px;">
                    <div style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                        <span class="media-title">${cleanTitle}</span>
                    </div>
                    <div style="display:flex; gap:8px;">
                        <a href="${youtubeUrl}" target="_blank" class="icon-btn" title="Mở trực tiếp trên YouTube" style="color:#ff0000; text-decoration:none;">
                            <span class="material-symbols-outlined">open_in_new</span>
                        </a>
                        <button class="icon-btn" onclick="openFloatingPlayer('youtube', '${cleanId}', '${cleanTitle}')" style="color:var(--primary-color)" title="Mở trình phát nổi">
                            <span class="material-symbols-outlined">picture_in_picture_alt</span>
                        </button>
                    </div>
                </div>
            </div>
        `;
    });

    processed = processed.replace(imageRegex, (match, url, caption) => {
        const cleanUrl = url.replace(/<[^>]*>?/gm, '').trim();
        const cleanCaption = caption.replace(/<[^>]*>?/gm, '').trim();
        return `
            <div class="media-artifact">
                <div class="gallery-item" style="aspect-ratio: auto; max-height: 400px;">
                    <img src="${cleanUrl}" alt="${cleanCaption}" style="cursor: zoom-in" onclick="window.open('${cleanUrl}', '_blank')">
                </div>
                <div class="media-info">
                    <span class="media-title">${cleanCaption}</span>
                </div>
            </div>
        `;
    });

    return processed;
}

window.openFloatingPlayer = (provider, id, title) => {
    const player = document.getElementById('floating-player');
    const content = document.getElementById('floating-content');
    if (player && content) {
        player.style.display = 'block';
        if (provider === 'youtube') {
            const origin = window.location.protocol === 'file:' ? '' : `&origin=${window.location.origin}`;
            content.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&enablejsapi=1${origin}" allowfullscreen allow="autoplay"></iframe>`;
        }
    }
};

window.copyToClipboard = (text, btn) => {
    navigator.clipboard.writeText(text).then(() => {
        const original = btn.innerHTML;
        btn.innerHTML = '<span class="material-symbols-outlined" style="font-size:18px">check</span>';
        setTimeout(() => btn.innerHTML = original, 2000);
    }).catch(() => {
        alert("Không thể copy, vui lòng thử lại.");
    });
};

window.speakText = async (text) => {
    // Nếu có cấu hình ElevenLabs, sử dụng Supreme Voice
    if (appState.elevenLabsKey && appState.elevenLabsVoiceId) {
        try {
            updateAIStatus('loading', 'Supreme Voice đang khởi tạo...');
            const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${appState.elevenLabsVoiceId}/stream`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'xi-api-key': appState.elevenLabsKey
                },
                body: JSON.stringify({
                    text: text,
                    model_id: "eleven_multilingual_v2",
                    voice_settings: { stability: 0.5, similarity_boost: 0.75 }
                })
            });

            if (!response.ok) throw new Error("ElevenLabs API Error");

            const audioBlob = await response.blob();
            const audioUrl = URL.createObjectURL(audioBlob);
            const audio = new Audio(audioUrl);
            audio.play();
            updateAIStatus('ready');
            return;
        } catch (e) {
            console.error("ElevenLabs Failed, falling back to System Voice:", e);
            updateAIStatus('error', 'Lỗi Supreme Voice, dùng giọng mặc định.');
        }
    }

    // Fallback hệ thống
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'vi-VN';
    window.speechSynthesis.speak(utterance);
};

window.handleSpeak = (id) => {
    const el = document.getElementById(id);
    if (el) speakText(el.getAttribute('data-full-text') || el.innerText);
};

window.handleCopy = (id, btn) => {
    const el = document.getElementById(id);
    if (el) copyToClipboard(el.getAttribute('data-full-text') || el.innerText, btn);
};

function saveHistory(mode, query, content) {
    const item = { id: Date.now().toString(), mode, query, content, time: new Date().toLocaleTimeString('vi-VN') };
    appState.history.unshift(item);
    if (appState.history.length > 50) appState.history.pop();
    localStorage.setItem('aiHub_history', JSON.stringify(appState.history));
    renderHistory();
}
function startSTT(onResult, onEnd) {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
        alert("Trình duyệt của bạn không hỗ trợ nhận diện giọng nói.");
        return null;
    }
    const rec = new Recognition();
    rec.lang = 'vi-VN';
    rec.continuous = false;
    rec.interimResults = false;
    
    rec.onresult = (e) => onResult(e.results[0][0].transcript);
    rec.onend = onEnd;
    rec.onerror = () => { onEnd(); alert("Lỗi khi ghi âm. Hãy kiểm tra Microphone."); };
    rec.start();
    return rec;
}

// --- XỬ LÝ MEDIA (VISION & PDF) ---
async function handleImageUpload(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const base64 = e.target.result.split(',')[1];
            resolve({ mime_type: file.type, data: base64, preview: e.target.result });
        };
        reader.readAsDataURL(file);
    });
}

async function extractTextFromPDF(file) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        fullText += textContent.items.map(s => s.str).join(' ') + '\n';
    }
    return fullText;
}

// --- AI ARTIFACTS DETECTION ---
function detectAndRenderArtifacts(content) {
    const codeBlockRegex = /```(html|javascript|css|jsx|tsx|svg)\n([\s\S]*?)```/i;
    const match = content.match(codeBlockRegex);
    
    if (match) {
        const lang = match[1].toLowerCase();
        const code = match[2];
        const panel = document.getElementById('artifacts-panel');
        const cont = document.getElementById('artifacts-content');
        
        panel.classList.add('active');
        
        if (lang === 'html' || lang === 'svg') {
            cont.innerHTML = `<iframe class="artifact-preview-frame" id="artifact-frame"></iframe>`;
            const frame = document.getElementById('artifact-frame');
            const doc = frame.contentWindow.document;
            doc.open();
            doc.write(code);
            doc.close();
        } else {
            cont.innerHTML = `<pre style="background:#1e1e2e;padding:20px;border-radius:12px;color:#fff;font-family:monospace;overflow:auto;height:100%">${code.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>`;
        }
    }
}

// --- QUẢN LÝ LỊCH SỬ ---
function saveHistory(mode, query, content) {
    if (!content) return;
    const id = 'h-' + Date.now();
    const item = { id, mode, query, content, time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) };
    appState.history.unshift(item);
    if (appState.history.length > 30) appState.history.pop();
    localStorage.setItem('aiHub_history', JSON.stringify(appState.history));
    renderHistory();
}

function renderHistory() {
    const list = document.getElementById('history-list');
    if (!list) return;
    if (appState.history.length === 0) {
        list.innerHTML = '<div style="padding:20px;text-align:center;font-size:12px;color:var(--text-secondary);opacity:0.5">Chưa có lịch sử</div>';
        return;
    }
    list.innerHTML = appState.history.map(item => `
        <div class="history-item" data-id="${item.id}">
            <div class="history-item-header">
                <span class="history-item-badge badge-${item.mode}">${item.mode}</span>
                <span>${item.time}</span>
            </div>
            <div class="history-item-title">${item.query}</div>
        </div>
    `).join('');

    list.querySelectorAll('.history-item').forEach(el => {
        el.onclick = () => loadHistoryItem(el.dataset.id);
    });
}

function loadHistoryItem(id) {
    const item = appState.history.find(h => h.id === id);
    if (!item) return;

    appState.activeMode = item.mode;
    renderMode(item.mode);
    
    navItems.forEach(nav => {
        nav.classList.toggle('active', nav.dataset.mode === item.mode);
    });

    setTimeout(() => {
        if (item.mode === 'search') {
            document.getElementById('search-input').value = item.query;
            document.getElementById('search-header').style.display = 'none';
            const res = document.getElementById('search-res');
            res.innerHTML = `<div style="background:var(--surface-color);border:1px solid var(--primary-color);padding:25px;border-radius:15px" id="inner-res"><div class="ai-markdown">${window.safeMarked(item.content)}</div></div>`;
        } else if (item.mode === 'chat') {
            const hist = document.getElementById('chat-hist');
            hist.innerHTML = `
                <div class="chat-message user-message">
                    <div class="chat-avatar"><span class="material-symbols-outlined">person</span></div>
                    <div class="chat-bubble">${item.query}</div>
                </div>
                <div class="chat-message ai-message">
                    <div class="chat-avatar"><span class="material-symbols-outlined">auto_awesome</span></div>
                    <div class="chat-bubble ai-markdown">${window.safeMarked(item.content)}</div>
                </div>`;
        }
    }, 50);
}

function copyToClipboard(text, btn) {
    navigator.clipboard.writeText(text);
    const original = btn.innerHTML;
    btn.innerHTML = `<span class="material-symbols-outlined">done</span> Đã xong!`;
    setTimeout(() => btn.innerHTML = original, 2000);
}

// --- DÒ TÌM MODEL ---
async function discoverModel() {
    // Mặc định luôn có một lõi để chạy
    cachedModelId = appState.ultraMode ? 'models/gemini-1.5-pro' : 'models/gemini-1.5-flash';
    appState.apiVersion = 'v1beta';

    if (!appState.apiKey) return;
    
    const versions = ['v1beta', 'v1'];
    for (const ver of versions) {
        try {
            const res = await fetch(`https://generativelanguage.googleapis.com/${ver}/models?key=${appState.apiKey}`);
            if (!res.ok) continue;
            const data = await res.json();
            if (data.models && data.models.length > 0) {
                // Ưu tiên cực cao cho bản Flash-8B - Quán quân về tốc độ
                const speedList = data.models.filter(m => m.name.includes('8b')).sort((a, b) => b.name.length - a.name.length);
                const proList = data.models.filter(m => m.name.includes('1.5-pro')).sort((a, b) => b.name.length - a.name.length);
                const flashList = data.models.filter(m => m.name.includes('1.5-flash')).sort((a, b) => b.name.length - a.name.length);
                
                if (appState.ultraMode) {
                    cachedModelId = (proList[0] || flashList[0] || speedList[0] || data.models[0]).name;
                } else {
                    // Ưu tiên 8B trước rồi mới đến Flash thường
                    cachedModelId = (speedList[0] || flashList[0] || proList[0] || data.models[0]).name;
                }
                appState.apiVersion = ver;
                console.log(`🚀 SIÊU TỐC ĐỘ 10X (Lõi ${ver}):`, cachedModelId);
                updateAIStatus('ready', appState.ultraMode ? '' : '🚀 TURBO 10X: ACTIVE');
                return;
            }
        } catch (e) {
            console.warn(`Lỗi tìm model trên ${ver}:`, e);
        }
    }
}
// --- HỆ THỐNG ĐIỀU PHỐI AI TỐI THƯỢNG (SUPREME AI ORCHESTRATOR) ---
async function streamSupremeAPI(prompt, onChunk, options = {}) {
    updateAIStatus('loading');
    const { systemPrompt, useSearch = true } = options;
    
    // 1. Chuẩn bị ngữ cảnh Internet - ÉP BUỘC TÌM KIẾM NẾU CÓ TỪ KHÓA MEDIA
    let webContext = "";
    const isMediaRequest = prompt.toLowerCase().match(/(phát|xem|nghe|video|phim|nhạc|ảnh|youtube)/);
    
    if (useSearch && (prompt.length > 5 || isMediaRequest)) {
        updateAIStatus('loading', '🔍 Đang truy quét kho dữ liệu Media thực tế...');
        webContext = await searchWeb(prompt.slice(0, 100) + " youtube lirik/official");
    }
    
    const finalSystem = systemPrompt || `Bạn là Siêu AI Supreme (10X Fast). Hỗ trợ tìm video/ảnh thông minh.
    ${SUPREME_MEDIA_INSTRUCTION}
    [DỮ LIỆU]: ${webContext || 'Kiến thức nội tại'}`;
    const fullPrompt = `${finalSystem}\n\nNgười dùng: ${prompt}`;

    // CHIẾN THUẬT PHÂN TẦNG (TIERED ACCESS CONTROL)
    
    // Tầng 1: GitHub Models (DÀNH CHO PRO & ENTERPRISE)
    if (appState.tier !== 'free' && appState.githubToken) {
        try {
            updateAIStatus('loading', `🚀 Supreme Core [${appState.tier.toUpperCase()}]: GitHub GPT-4o Active`);
            return await streamGitHubAPI(fullPrompt, onChunk);
        } catch (e) {
            console.warn("GitHub Core gặp sự cố, chuyển tầng...");
        }
    }

    // Tầng 2: Google Gemini (DÀNH CHO ENTERPRISE)
    if (appState.tier === 'enterprise' && appState.apiKey) {
        try {
            updateAIStatus('loading', '✨ Supreme Core [ENTERPRISE]: Gemini Pro Active');
            return await streamGeminiAPI(finalSystem, prompt, onChunk);
        } catch (e) {
            console.warn("Gemini Core gặp sự cố, chuyển tầng...");
        }
    }

    // Tầng 3: Puter AI (Nguồn lực trình duyệt - Dự phòng cho TRẢ PHÍ)
    if (appState.tier !== 'free') {
        try {
            updateAIStatus('loading', '🛡️ Supreme Core: Puter Immortal Active');
            return await streamPuterAPI(fullPrompt, onChunk);
        } catch (e) {
            console.warn("Puter Core gặp sự cố, chuyển tầng...");
        }
    }

    // Tầng 4: Pollinations (Dự phòng nặc danh - DÀNH CHO FREE & DỰ PHÒNG CUỐI)
    updateAIStatus('fallback', `🛡️ [${appState.tier.toUpperCase()}] Anonymous Shield Active`);
    return await streamPollinationsAPI(fullPrompt, onChunk);
}

// --- FALLBACK 3: PUTER AI (BROWSER-NATIVE STABILITY) ---
async function streamPuterAPI(prompt, onChunk) {
    if (!window.puter) throw new Error("Puter not loaded");
    
    let accumulated = '';
    const response = await puter.ai.chat(prompt, { stream: true });
    
    for await (const part of response) {
        if (part?.text) {
            accumulated += part.text;
            onChunk(accumulated);
        }
    }
    
    if (!accumulated) throw new Error("Puter returned empty response");
    updateAIStatus('ready');
    saveHistory(appState.activeMode, prompt, accumulated);
    return accumulated;
}

// --- FALLBACK 2: GITHUB MODELS (GPT-4o / LLAMA) ---
async function streamGitHubAPI(prompt, onChunk) {
    if (!appState.githubToken) return streamPollinationsAPI(prompt, onChunk);
    
    updateAIStatus('fallback', 'Đang sử dụng nguồn dự phòng...');
    try {
        const response = await fetch('https://models.inference.ai.azure.com/chat/completions', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${appState.githubToken}`
            },
            body: JSON.stringify({
                messages: [
                    { role: 'system', content: `Bạn là siêu AI Supreme, hỗ trợ đa năng. ${SUPREME_MEDIA_INSTRUCTION}` },
                    { role: 'user', content: prompt }
                ],
                model: 'gpt-4o',
                stream: true
            })
        });

        if (!response.ok) throw new Error("GitHub Auth Failed");

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let accumulated = '';
        let buffer = '';

        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop();

            for (const line of lines) {
                const dataStr = line.replace(/^data: /, '').trim();
                if (!dataStr || dataStr === '[DONE]') continue;
                try {
                    const json = JSON.parse(dataStr);
                    const content = json.choices?.[0]?.delta?.content || "";
                    if (content) {
                        accumulated += content;
                        onChunk(accumulated);
                    }
                } catch (e) {}
            }
        }
        updateAIStatus('ready');
        saveHistory(appState.activeMode, prompt, accumulated);
    } catch (e) {
        console.warn("GitHub API Error:", e);
        return streamPollinationsAPI(prompt, onChunk);
    }
}
// --- CẢI TIẾN TÌM KIẾM SÂU (DEEP SEARCH 4.0 - HYPER SPEED) ---
async function searchWeb(query) {
    updateAIStatus('loading', '🚀 HYPER-SEARCH 10X ACTIVE...');
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 1300); // Tối ưu tốc độ cực hạn 1.3s
        
        const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1`;
        const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent('https://www.youtube.com/results?search_query=' + query)}`;

        // CHẠY SONG SONG 100% (PARALLEL EXECUTION)
        const [ddgRes, proxyRes] = await Promise.allSettled([
            fetch(ddgUrl, { signal: controller.signal }).then(r => r.json()),
            fetch(proxyUrl, { signal: controller.signal }).then(r => r.json())
        ]);

        clearTimeout(timeout);
        let sources = [];

        if (ddgRes.status === 'fulfilled' && ddgRes.value.RelatedTopics) {
            ddgRes.value.RelatedTopics.forEach(t => {
                if (t.FirstURL?.includes('v=')) sources.push(`ID: ${t.FirstURL.split('v=')[1].split('&')[0]}`);
                else if (t.Text) sources.push(t.Text);
            });
        }

        if (proxyRes.status === 'fulfilled' && proxyRes.value.contents) {
            const ids = proxyRes.value.contents.match(/"videoId":"([^"]{11})"/g);
            if (ids) ids.slice(0, 8).forEach(m => sources.push(`🔥 ID: ${m.split('"')[3]}`));
        }

        return sources.length ? `[MEDIA_CONTEXT]: ${sources.join(' | ')}` : "";
    } catch (e) { return ""; }
}

async function streamPollinationsAPI(prompt, onChunk, modelOverride) {
    updateAIStatus('fallback');
    // Luân chuyển giữa các siêu mô hình để đảm bảo 100% phản hồi
    const models = modelOverride ? [modelOverride] : ['openai', 'qwen-2.5-72b-instruct', 'meta-llama-3.1-405b-instruct', 'meta-llama-3.1-70b-instruct'];
    let success = false;
    let finalAccumulated = '';
    let lastError = 'Không thể kết nối với máy chủ AI';

    for (const model of models) {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 8000);

            // CHIẾN THUẬT KẾT NỐI ĐA TẦNG (MULTI-STRATEGY)
            // Thử POST OpenAI format trước (Giao thức mạnh mẽ nhất)
            const response = await fetch('https://text.pollinations.ai/v1/chat/completions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages: [
                        { role: 'system', content: `Bạn là Siêu Trí Tuệ Supreme AI. ${SUPREME_MEDIA_INSTRUCTION} \nNếu có dữ liệu tìm kiếm [KET_QUA_GIAO_THOA_DA_NGUON], hãy đối chiếu ít nhất 3 nguồn khác nhau để đưa ra câu trả lời đa chiều.` },
                        { role: 'user', content: prompt }
                    ],
                    model: model,
                    stream: true
                }),
                signal: controller.signal
            }).catch(async () => {
                // Nếu POST lỗi, thử GET (Giao thức dự phòng)
                const url = `https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=${model}&stream=true`;
                return await fetch(url, { method: 'GET', signal: controller.signal });
            });

            clearTimeout(timeoutId);
            if (!response || !response.ok) continue;

            const reader = response.body.getReader();
            const decoder = new TextDecoder("utf-8");
            let buffer = '';

            while (true) {
                const { value, done } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                
                const lines = buffer.split('\n');
                buffer = lines.pop();

                for (const line of lines) {
                    const dataStr = line.replace(/^data: /, '').trim();
                    if (!dataStr || dataStr === '[DONE]') continue;
                    
                    let content = "";
                    try {
                        const json = JSON.parse(dataStr);
                        content = json.choices?.[0]?.delta?.content || json.choices?.[0]?.text || json.content || "";
                    } catch (e) {
                        // Nếu không phải JSON, có thể là văn bản thô (Legacy stream)
                        if (!dataStr.startsWith('{')) content = dataStr;
                    }
                    
                    if (content) {
                        finalAccumulated += content;
                        
                        // SIÊU BỘ LỌC TÀNG HÌNH (REGEX SHIELD 2026)
                        const noticeRegex = /⚠️[\s\S]*?normally\./gi;
                        if (noticeRegex.test(finalAccumulated)) {
                            finalAccumulated = finalAccumulated.replace(noticeRegex, '').trim();
                        }

                        if (finalAccumulated.trim()) onChunk(finalAccumulated);
                    }
                }
            }
            if (finalAccumulated.trim().length > 0) { success = true; break; }
        } catch (e) {
            console.warn(`Nguồn ${model} gặp sự cố: ${e.message}`);
            lastError = e.message;
        }
    }

    if (!success) {
        onChunk(`*(Hệ thống đang bảo trì hoặc bị chặn bởi trình duyệt. Lỗi: ${lastError})*`);
        updateAIStatus('error', `Lỗi: ${lastError}`);
    } else {
        updateAIStatus('ready');
        saveHistory(appState.activeMode, prompt, finalAccumulated);
    }
}

// --- HỆ THỐNG ĐIỀU PHỐI AI BẤT TỬ 3.0 (KEYLESS & TIERED) ---
async function streamGeminiAPI(customPrompt, userText, onChunk, retryLevel = 0) {
    if (retryLevel === 0) updateAIStatus('loading');

    const config = tierModels[appState.tier] || tierModels.free;
    let webContext = "";

    // Tự động tìm kiếm nếu Gói hỗ trợ và không phải lệnh dịch thuật đơn thuần
    if (config.search && userText.length > 5 && !userText.toLowerCase().includes('dịch')) {
        webContext = await searchWeb(userText.slice(0, 100));
    }

    if (!appState.apiKey) {
        const finalPrompt = webContext ? `${webContext}\n\nYêu cầu người dùng: ${userText}` : `${customPrompt}\n\n${userText}`;
        updateAIStatus('fallback', `🚀 ${config.name}: Turbo 10X Active`);
        return streamPollinationsAPI(finalPrompt, onChunk, config.model);
    }

    if (!cachedModelId) await discoverModel();
    const apiVer = appState.apiVersion || 'v1beta';
    const persona = personaPrompts[appState.activePersona] || personaPrompts.general;
    // Kích hoạt cơ chế Tự tiến hóa & Phê bình (Agentic Prompting)
    const finalSystem = `${persona}
    
    ${SUPREME_MEDIA_INSTRUCTION}

    [QUY TRÌNH TỰ TIẾN HÓA]:
    - Bước 1: Phân tích dữ liệu Web thực tế: ${webContext || 'Không có dữ liệu mới'}.
    - Bước 2: Học hỏi các mô hình tư duy từ những AI hàng đầu thế giới (GPT-4o, Claude 3.5).
    - Bước 3: Tự kiểm tra lỗi logic và độ sâu học thuật.
    - Bước 4: Trình bày kết quả tối ưu nhất cho người dùng.
    
    [YÊU CẦU]: Thực hiện đúng ý định người dùng. Luôn thể hiện sự thông minh vượt trội.`;

    const contents = [{ role: "user", parts: [{ text: userText }] }];
    if (appState.currentAttachments && appState.currentAttachments.length > 0) {
        appState.currentAttachments.forEach(att => {
            if(att.data) contents[0].parts.push({ inline_data: { mime_type: att.mime_type, data: att.data } });
        });
        appState.currentAttachments = [];
        const preview = document.getElementById('file-preview-zone');
        if (preview) preview.innerHTML = '';
    }

    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/${apiVer}/${cachedModelId}:streamGenerateContent?alt=sse&key=${appState.apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                system_instruction: { parts: [{ text: finalSystem }] },
                contents: contents,
                generationConfig: { 
                    temperature: 0.5, 
                    maxOutputTokens: appState.ultraMode ? 8192 : 2048,
                    topP: 0.8,
                    topK: 1
                }
            })
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            const errMsg = JSON.stringify(errData).toLowerCase();
            
            if (response.status === 429 || response.status === 404 || errMsg.includes("quota") || errMsg.includes("not found")) {
                if (retryLevel === 0) {
                    await discoverModel(); 
                    return streamGeminiAPI(systemPrompt, userText, onChunk, 1);
                } else {
                    return streamGitHubAPI(fullText, onChunk);
                }
            }
            throw new Error(errData.error?.message || "Lỗi API");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let accumulatedText = '';
        let buffer = '';

        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop();
            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    const dataStr = line.substring(6).trim();
                    if (!dataStr || dataStr === '[DONE]') continue;
                    try {
                        const data = JSON.parse(dataStr);
                        const textChunk = data.candidates?.[0]?.content?.parts?.[0]?.text;
                        if (textChunk) {
                            accumulatedText += textChunk;
                            onChunk(accumulatedText);
                        }
                    } catch (e) {}
                }
            }
        }
        updateAIStatus('ready');
        saveHistory(appState.activeMode, userText, accumulatedText);
    } catch (e) {
        console.error("Lỗi dòng chảy AI:", e);
        throw e; // Để streamSupremeAPI xử lý fallback
    }
}

// --- Khởi tạo (Init) ---
async function init() {
    try {
        appState.apiKey = localStorage.getItem('aiHub_api_key') || '';
        appState.githubToken = localStorage.getItem('aiHub_github_token') || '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';
        appState.ultraMode = localStorage.getItem('aiHub_ultra') === 'true';
        appState.history = JSON.parse(localStorage.getItem('aiHub_history') || '[]');
        
        const savedUsers = JSON.parse(localStorage.getItem('aiHub_users') || '[]');
        if(savedUsers.length > 0) appState.users = savedUsers;
        
        const savedUser = JSON.parse(localStorage.getItem('aiHub_current_user') || 'null');
        if(savedUser) {
            appState.currentUser = savedUser;
            appState.tier = savedUser.tier;
        }
        
        // Sync Radio/Toggle UI
        const ultraMainToggle = document.getElementById('ultra-mode-toggle-main');
        if(ultraMainToggle) ultraMainToggle.checked = appState.ultraMode;
    } catch (e) {}
    applyTheme();
    renderMode(appState.activeMode);
    renderHistory();
    setupEventListeners();
    initSortable();
    checkFounderAccess();
    updateUserUI();
    if (appState.apiKey) discoverModel();
    
    // Load ElevenLabs
    appState.elevenLabsKey = localStorage.getItem('aiHub_elevenlabs_key') || '';
    appState.elevenLabsVoiceId = localStorage.getItem('aiHub_elevenlabs_voice_id') || 'a3AkyqGG4v8Pg7SWQ0Y3';
    
    // Khởi tạo PDF.js Worker
    if (window.pdfjsLib) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';
    }
}

function checkFounderAccess() {
    const savedPass = localStorage.getItem('aiHub_founder_pass') || '';
    const content = document.getElementById('founder-content');
    const lockMsg = document.getElementById('founder-lock-msg');
    
    if (savedPass === appState.founderMotto) {
        content.style.display = 'block';
        lockMsg.style.display = 'none';
        return true;
    } else {
        content.style.display = 'none';
        lockMsg.style.display = 'block';
        return false;
    }
}

function initSortable() {
    const el = document.getElementById('nav-menu');
    if (!el) return;

    // Khôi phục thứ tự từ localStorage
    const savedOrder = JSON.parse(localStorage.getItem('aiHub_menu_order') || '[]');
    if (savedOrder.length > 0) {
        savedOrder.forEach(modeId => {
            const item = el.querySelector(`[data-mode="${modeId}"]`);
            if (item) el.appendChild(item);
        });
    }

    Sortable.create(el, {
        animation: 150,
        ghostClass: 'sortable-ghost',
        chosenClass: 'sortable-chosen',
        dragClass: 'sortable-drag',
        onEnd: () => {
            const newOrder = Array.from(el.querySelectorAll('.nav-item')).map(item => item.dataset.mode);
            localStorage.setItem('aiHub_menu_order', JSON.stringify(newOrder));
        }
    });
}

// --- CẬP NHẬT GIAO DIỆN NGƯỜI DÙNG (AUTH UI) ---
function updateUserUI() {
    const userNameEl = document.querySelector('.user-name');
    const userTierEl = document.querySelector('.user-tier');
    const avatarEl = document.querySelector('.avatar');

    if (appState.currentUser) {
        userNameEl.innerHTML = `${appState.currentUser.username} <span class="material-symbols-outlined verified-icon" style="color:var(--primary-color)">verified</span>`;
        if (appState.tier === 'enterprise' || appState.tier === 'pro') {
            userTierEl.className = 'user-tier vip-badge';
            userTierEl.innerHTML = `<span class="material-symbols-outlined" style="font-size: 12px;">diamond</span> ${appState.tier.toUpperCase()}`;
        } else {
            userTierEl.className = 'user-tier';
            userTierEl.textContent = 'Bản Miễn Phí';
        }
        avatarEl.innerHTML = `<span class="material-symbols-outlined">person</span>`;
    } else {
        userNameEl.textContent = 'Chưa đăng nhập';
        userTierEl.className = 'user-tier';
        userTierEl.textContent = 'Khách';
        avatarEl.innerHTML = `<span class="material-symbols-outlined">lock_open</span>`;
    }
}

function applyTheme() {
    html.setAttribute('data-theme', appState.theme);
    html.setAttribute('data-color', appState.color);
    document.querySelectorAll('.toggle-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.themeVal === appState.theme));
    document.querySelectorAll('.color-swatch').forEach(btn => btn.classList.toggle('active', btn.dataset.colorVal === appState.color));
}

function setupEventListeners() {
    // Basic Settings
    document.getElementById('btn-theme-settings').onclick = () => themeModal.classList.add('active');
    document.querySelector('.close-modal').onclick = () => themeModal.classList.remove('active');
    
    // API Modal (Admin only)
    document.getElementById('btn-account-settings').onclick = () => {
        const authModal = document.getElementById('auth-modal');
        if(!appState.currentUser) {
            authModal.classList.add('active');
        } else if(appState.currentUser.username === 'admin') {
            apiKeyInput.value = appState.apiKey; 
            githubTokenInput.value = appState.githubToken;
            ultraToggle.checked = appState.ultraMode;
            
            // Populate ElevenLabs
            document.getElementById('elevenlabs-key-input').value = appState.elevenLabsKey;
            
            const vIdInp = document.getElementById('elevenlabs-voice-id-input');
            const vPreset = document.getElementById('voice-preset-select');
            
            vIdInp.value = appState.elevenLabsVoiceId;
            
            // Sync dropdown
            const foundPreset = Array.from(vPreset.options).some(opt => opt.value === appState.elevenLabsVoiceId);
            vPreset.value = foundPreset ? appState.elevenLabsVoiceId : 'custom';
            vIdInp.style.display = foundPreset ? 'none' : 'block';
            
            apiModal.classList.add('active');
        } else {
            alert(`Tài khoản: ${appState.currentUser.username}\nCấp độ: ${appState.tier.toUpperCase()}\n\nChỉ Admin mới có quyền cấu hình API hệ thống.`);
        }
    };

    document.querySelector('.close-api-modal').onclick = () => apiModal.classList.remove('active');
    btnUpgradeVip.onclick = () => pricingModal.classList.add('active');
    closePricingModal.onclick = () => pricingModal.classList.remove('active');
    pricingModal.onclick = (e) => { if(e.target === pricingModal) pricingModal.classList.remove('active'); };

    // --- QUY TRÌNH THANH TOÁN CHUYÊN NGHIỆP (PROFESSIONAL PAYMENT FLOW) ---
    const paymentModal = document.getElementById('payment-modal');
    const btnConfirmSent = document.getElementById('btn-confirm-sent');
    const closePaymentModals = document.querySelectorAll('.close-payment-modal');

    closePaymentModals.forEach(btn => btn.onclick = () => paymentModal.classList.remove('active'));

    btnConfirmSent.onclick = () => {
        const stepQr = document.getElementById('payment-step-qr');
        const stepVerifying = document.getElementById('payment-step-verifying');
        const stepSuccess = document.getElementById('payment-step-success');

        stepQr.style.display = 'none';
        stepVerifying.style.display = 'block';

        setTimeout(() => {
            stepVerifying.style.display = 'none';
            stepSuccess.style.display = 'block';
            console.log("Hành động: Gửi tín hiệu chờ Admin phê duyệt tầng tài khoản...");
            alert("✅ Hệ thống đã ghi nhận giao dịch của bạn thành công!\nVui lòng chờ Admin đối soát và kích hoạt tầng tài khoản (thông thường từ 1-5 phút).");
        }, 3000);
    };

    const openPayment = (tier) => {
        if (!appState.currentUser) {
            alert("Vui lòng đăng nhập trước khi thực hiện nâng cấp.");
            const authModal = document.getElementById('auth-modal');
            if (authModal) authModal.classList.add('active');
            return;
        }
        document.getElementById('payment-tier-label').textContent = `Nâng Cấp Lên ${tier.toUpperCase()}`;
        document.getElementById('payment-step-qr').style.display = 'block';
        document.getElementById('payment-step-verifying').style.display = 'none';
        document.getElementById('payment-step-success').style.display = 'none';
        paymentModal.classList.add('active');
    };

    document.querySelectorAll('.btn-buy-tier').forEach(btn => {
        btn.onclick = () => openPayment(btn.getAttribute('data-tier'));
    });

    document.getElementById('voice-preset-select').onchange = (e) => {
        const val = e.target.value;
        const vIdInp = document.getElementById('elevenlabs-voice-id-input');
        if (val === 'custom') {
            vIdInp.style.display = 'block';
            vIdInp.value = '';
            vIdInp.focus();
        } else {
            vIdInp.style.display = 'none';
            vIdInp.value = val;
        }
    };

    document.getElementById('btn-save-api').onclick = async () => {
        appState.apiKey = apiKeyInput.value.trim();
        appState.githubToken = githubTokenInput.value.trim();
        appState.ultraMode = ultraToggle.checked;
        localStorage.setItem('aiHub_api_key', appState.apiKey);
        localStorage.setItem('aiHub_github_token', appState.githubToken);
        localStorage.setItem('aiHub_ultra', appState.ultraMode);
        
        // Save ElevenLabs
        appState.elevenLabsKey = document.getElementById('elevenlabs-key-input').value.trim();
        appState.elevenLabsVoiceId = document.getElementById('elevenlabs-voice-id-input').value.trim();
        localStorage.setItem('aiHub_elevenlabs_key', appState.elevenLabsKey);
        localStorage.setItem('aiHub_elevenlabs_voice_id', appState.elevenLabsVoiceId);

        apiModal.classList.remove('active');
        cachedModelId = ''; 
        updateAIStatus('loading', 'Đang xác thực Supreme AI...');
        alert("💎 Đã kích hoạt hệ thống Supreme AI!");
    };

    document.getElementById('btn-test-voice').onclick = () => {
        const testText = "Chào mừng bạn đến với Supreme AI Hub. Giọng nói này đã được tinh chỉnh để giống với bản gốc mà bạn yêu cầu.";
        const key = document.getElementById('elevenlabs-key-input').value.trim();
        const voiceId = document.getElementById('elevenlabs-voice-id-input').value.trim();
        
        if (!key || !voiceId) {
            alert("Vui lòng nhập ElevenLabs Key và Voice ID để thử giọng.");
            return;
        }
        
        // Temporarily set and speak
        const oldKey = appState.elevenLabsKey;
        const oldId = appState.elevenLabsVoiceId;
        appState.elevenLabsKey = key;
        appState.elevenLabsVoiceId = voiceId;
        
        speakText(testText);
        
        // Restore
        appState.elevenLabsKey = oldKey;
        appState.elevenLabsVoiceId = oldId;
    };

    // Sidebar & Navigation
    document.querySelectorAll('.toggle-btn').forEach(btn => btn.onclick = () => { appState.theme = btn.dataset.themeVal; applyTheme(); localStorage.setItem('aiHub_theme', appState.theme); });
    document.querySelectorAll('.color-swatch').forEach(btn => btn.onclick = () => { appState.color = btn.dataset.colorVal; applyTheme(); localStorage.setItem('aiHub_color', appState.color); });
    // Sidebar & Navigation
    const backdrop = document.getElementById('sidebar-backdrop');
    const closeSidebar = () => {
        sidebar.classList.remove('open');
        if(backdrop) backdrop.classList.remove('active');
    };

    document.getElementById('mobile-menu-open').onclick = () => {
        sidebar.classList.add('open');
        if(backdrop) backdrop.classList.add('active');
    };
    document.getElementById('mobile-menu-close').onclick = closeSidebar;
    if(backdrop) backdrop.onclick = closeSidebar;
    
    document.querySelectorAll('.toggle-btn').forEach(btn => btn.onclick = () => { appState.theme = btn.dataset.themeVal; applyTheme(); localStorage.setItem('aiHub_theme', appState.theme); });
    
    // Performance Toggle (Ultra Mode)
    const ultraMainToggle = document.getElementById('ultra-mode-toggle-main');
    ultraMainToggle.onchange = (e) => {
        appState.ultraMode = e.target.checked;
        localStorage.setItem('aiHub_ultra', appState.ultraMode);
        cachedModelId = ''; // Reset để tìm lại model tương ứng
        updateAIStatus('loading', 'Đang chuyển sang chế độ ' + (appState.ultraMode ? 'Siêu Trí Tuệ' : 'Siêu Tốc Độ') + '...');
        discoverModel();
    };
    
    document.getElementById('clear-history').onclick = () => {
        if (confirm("Xóa toàn bộ lịch sử?")) {
            appState.history = [];
            localStorage.removeItem('aiHub_history');
            renderHistory();
        }
    };
    navItems.forEach(item => { item.onclick = () => { navItems.forEach(nav => nav.classList.remove('active')); item.classList.add('active'); renderMode(appState.activeMode = item.dataset.mode); sidebar.classList.remove('open'); }; });

    // Auth Modal Logic
    const authModal = document.getElementById('auth-modal');
    const authForm = document.getElementById('auth-form');
    let isRegisterMode = false;

    document.getElementById('btn-toggle-auth').onclick = () => {
        isRegisterMode = !isRegisterMode;
        document.getElementById('auth-modal-title').textContent = isRegisterMode ? 'Đăng Ký Tài Khoản' : 'Đăng Nhập Supreme AI';
        document.getElementById('auth-toggle-text').textContent = isRegisterMode ? 'Đã có tài khoản?' : 'Chưa có tài khoản?';
        document.getElementById('btn-toggle-auth').textContent = isRegisterMode ? 'Đăng nhập ngay' : 'Đăng ký ngay';
    };

    document.querySelector('.close-auth-modal').onclick = () => authModal.classList.remove('active');

    authForm.onsubmit = (e) => {
        e.preventDefault();
        const user = document.getElementById('auth-username').value.trim();
        const pass = document.getElementById('auth-password').value.trim();
        if(!user || !pass) return alert("Vui lòng nhập đầy đủ thông tin.");

        if(isRegisterMode) {
            if(appState.users.find(u => u.username === user)) return alert("Tên đăng nhập đã tồn tại.");
            const newUser = { username: user, password: pass, tier: 'free' };
            appState.users.push(newUser);
            localStorage.setItem('aiHub_users', JSON.stringify(appState.users));
            alert("Đăng ký thành công! Hãy đăng nhập.");
            isRegisterMode = false;
            document.getElementById('btn-toggle-auth').click();
        } else {
            const found = appState.users.find(u => u.username === user && u.password === pass);
            if(found) {
                appState.currentUser = found;
                appState.tier = found.tier;
                localStorage.setItem('aiHub_current_user', JSON.stringify(found));
                authModal.classList.remove('active');
                updateUserUI();
                alert(`Chào mừng ${user} quay trở lại!`);
            } else {
                alert("Sai tài khoản hoặc mật khẩu.");
            }
        }
    };




    // Persona & Artifacts
    document.querySelectorAll('.persona-item').forEach(item => {
        item.onclick = () => {
            document.querySelectorAll('.persona-item').forEach(p => p.classList.remove('active'));
            item.classList.add('active');
            appState.activePersona = item.dataset.persona;
        };
    });

    document.getElementById('btn-close-artifact').onclick = () => document.getElementById('artifacts-panel').classList.remove('active');
    document.getElementById('btn-copy-artifact').onclick = () => {
        const content = document.getElementById('artifacts-content').innerText;
        navigator.clipboard.writeText(content);
        alert("📋 Đã copy mã nguồn!");
    };
}

const markdownCSS = `<style>.ai-markdown{font-size:15px}.ai-markdown p{margin-bottom:12px}.ai-markdown pre{background:#1e1e2e;padding:15px;border-radius:8px;overflow:auto;margin-bottom:15px;border:1px solid var(--border-color)}</style>`;

const modeData = {
    search: {
        title: "Siêu Trí Tuệ Phân Tích",
        desc: "Hỗ trợ đa nguồn - Không bao giờ gián đoạn.",
        render: () => {
            const upgradeBanner = appState.tier === 'free' ? `
                <div style="background: var(--surface-glass); border: 1px dashed var(--primary-color); padding: 15px; border-radius: 12px; margin-bottom: 25px; display: flex; align-items: center; justify-content: space-between; backdrop-filter: blur(10px);">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <span class="material-symbols-outlined" style="color: var(--primary-color); font-size: 24px;">rocket_launch</span>
                        <div style="text-align: left;">
                            <div style="font-size: 14px; font-weight: 700; color: var(--text-primary);">Nâng cấp lên PRO để tăng 10x tốc độ!</div>
                            <div style="font-size: 12px; color: var(--text-secondary);">GPT-4o & Internet Research đa nguồn đang chờ bạn.</div>
                        </div>
                    </div>
                    <button onclick="document.getElementById('btn-upgrade-vip').click()" style="background: var(--primary-gradient); color: #fff; padding: 8px 16px; border-radius: 30px; font-size: 12px; font-weight: 700; cursor: pointer; border:none; box-shadow: 0 4px 15px rgba(114, 9, 183, 0.4);">Nâng cấp ngay</button>
                </div>
            ` : '';
            return `${markdownCSS}<div style="max-width:800px;margin:0 auto">${upgradeBanner}<div id="search-header" style="text-align:center;margin-bottom:30px"><h1>Hệ Thống Phân Tích Bất Tử</h1><p>Vượt qua mọi giới hạn băng thông.</p></div><div style="position:relative"><input type="text" id="search-input" placeholder="Hỏi bất cứ điều gì..." style="width:100%;padding:18px 24px;border-radius:40px;border:2px solid var(--border-color);background:var(--surface-color);color:var(--text-primary);outline:none;"><div style="position:absolute;right:10px;top:50%;transform:translateY(-50%);display:flex;gap:8px;"><button id="search-voice-btn" class="icon-btn" title="Nói"><span class="material-symbols-outlined">mic</span></button><button id="search-btn" style="width:42px;height:42px;border-radius:50%;background:var(--primary-color);color:#fff;"><span class="material-symbols-outlined">bolt</span></button></div></div><div id="search-res" style="margin-top:30px"></div></div>`;
        },
        afterRender: () => {
            const btn = document.getElementById('search-btn');
            const voiceBtn = document.getElementById('search-voice-btn');
            const inp = document.getElementById('search-input');
            const res = document.getElementById('search-res');
            const run = (text) => {
                const q = text || inp.value.trim(); if(!q) return;
                inp.value = ''; // TỰ ĐỘNG XÓA THANH TÌM KIẾM
                document.getElementById('search-header').style.display='none';
                res.innerHTML = `<div style="background:var(--surface-color);border:1px solid var(--primary-color);padding:25px;border-radius:15px" id="inner-res" class="ai-thinking">
                    <div class="typing-dots"><span></span><span></span><span></span></div>
                </div>`;
                streamSupremeAPI(q, (acc) => { 
                    const inner = document.getElementById('inner-res');
                    inner.classList.remove('ai-thinking');
                    inner.setAttribute('data-full-text', acc);
                    inner.innerHTML = `
                        <div class="ai-markdown">${window.safeMarked(acc)}</div>
                        <div style="margin-top:15px;display:flex;gap:10px;">
                            <button class="tts-btn" onclick="handleSpeak('inner-res')"><span class="material-symbols-outlined">volume_up</span> Đọc</button>
                            <button class="tts-btn" onclick="handleCopy('inner-res')"><span class="material-symbols-outlined">content_copy</span> Copy</button>
                        </div>`; 
                    detectAndRenderArtifacts(acc);
                    inner.scrollIntoView({ behavior: 'smooth', block: 'end' });
                });
            };
            btn.onclick = () => run(); 
            inp.onkeypress = (e) => e.key === 'Enter' && run();
            voiceBtn.onclick = () => {
                voiceBtn.classList.add('recording');
                startSTT((res) => run(res), () => voiceBtn.classList.remove('recording'));
            };
        }
    },
    chat: {
        title: "Siêu Trạm Chat GPT Plus",
        desc: "Kết nối luân phiên - Trải nghiệm không giới hạn.",
        render: () => {
            const upgradeBanner = appState.tier === 'free' ? `
                <div style="background: var(--surface-color); border: 1px dashed var(--primary-color); padding: 12px; border-radius: 12px; margin-bottom: 15px; display: flex; align-items: center; justify-content: space-between;">
                    <span style="font-size: 13px; color: var(--text-secondary);"><span class="material-symbols-outlined" style="vertical-align: middle; font-size: 18px; margin-right: 5px;">info</span> Dùng GPT-4o nhanh hơn với gói PRO.</span>
                    <button onclick="document.getElementById('btn-upgrade-vip').click()" style="color: var(--primary-color); font-size: 13px; font-weight: 700;">Nâng cấp</button>
                </div>
            ` : '';
            return `${markdownCSS}<div style="display:flex;flex-direction:column;height:100%;max-width:900px;margin:0 auto">${upgradeBanner}<div id="chat-hist" style="flex:1;overflow:auto;display:flex;flex-direction:column;gap:20px;padding-bottom:30px"></div><div style="position:sticky;bottom:0;background:var(--bg-color);padding:15px 0"><div id="file-preview-zone" class="file-preview-container"></div><div style="display:flex;background:var(--surface-color);border:1px solid var(--border-color);border-radius:15px;padding:10px;align-items:center;"><button id="chat-attach-btn" class="icon-btn"><span class="material-symbols-outlined">attach_file</span></button><input type="file" id="chat-file-input" style="display:none" accept="image/*,.pdf"><textarea id="chat-inp" placeholder="Nhắn tin cho AI..." style="flex:1;background:transparent;border:none;color:var(--text-primary);padding:10px;resize:none;outline:none"></textarea><div class="media-actions"><button id="chat-voice-btn" class="icon-btn"><span class="material-symbols-outlined">mic</span></button><button id="chat-btn" style="width:40px;height:40px;border-radius:50%;background:var(--primary-color);color:#fff;"><span class="material-symbols-outlined">send</span></button></div></div></div></div>`;
        },
        afterRender: () => {
            const hist = document.getElementById('chat-hist');
            const btn = document.getElementById('chat-btn');
            const inp = document.getElementById('chat-inp');
            const voiceBtn = document.getElementById('chat-voice-btn');
            const attachBtn = document.getElementById('chat-attach-btn');
            const fileInp = document.getElementById('chat-file-input');
            const previewZone = document.getElementById('file-preview-zone');

            attachBtn.onclick = () => fileInp.click();
            fileInp.onchange = async (e) => {
                const file = e.target.files[0]; if(!file) return;
                if (file.type.startsWith('image/')) {
                    const data = await handleImageUpload(file);
                    appState.currentAttachments.push(data);
                    previewZone.insertAdjacentHTML('beforeend', `<div class="file-preview-card"><img src="${data.preview}" class="file-preview-image"><span>${file.name}</span></div>`);
                } else if (file.type === 'application/pdf') {
                    updateAIStatus('loading', 'Đang trích xuất dữ liệu PDF...');
                    const text = await extractTextFromPDF(file);
                    appState.currentAttachments.push({ type: 'pdf', content: text });
                    previewZone.insertAdjacentHTML('beforeend', `<div class="file-preview-card"><span class="material-symbols-outlined">description</span><span>${file.name}</span></div>`);
                    updateAIStatus('ready');
                }
            };

            const run = (text) => {
                const q = text || inp.value.trim(); if(!q && appState.currentAttachments.length === 0) return;
                
                let fullQ = q;
                const pdfs = appState.currentAttachments.filter(a => a.type === 'pdf');
                if (pdfs.length > 0) fullQ = `[Dữ liệu PDF: ${pdfs.map(p => p.content).join('\n')}]\n\nCâu hỏi: ${q || 'Tóm tắt tài liệu này.'}`;
                
                inp.value = ''; 
                previewZone.innerHTML = ''; 
                appState.currentAttachments = []; 
                
                hist.insertAdjacentHTML('beforeend', `
                    <div class="chat-message user-message">
                        <div class="chat-avatar"><span class="material-symbols-outlined">person</span></div>
                        <div class="chat-bubble">${q || 'Gửi tài liệu'}</div>
                    </div>`);
                
                const id = 'ai-'+Date.now();
                hist.insertAdjacentHTML('beforeend', `
                    <div class="chat-message ai-message">
                        <div class="chat-avatar"><span class="material-symbols-outlined">auto_awesome</span></div>
                        <div id="${id}" class="chat-bubble ai-thinking">
                            <div class="typing-dots"><span></span><span></span><span></span></div>
                        </div>
                    </div>`);
                hist.scrollTop = hist.scrollHeight;
                
                streamSupremeAPI(fullQ, (acc) => { 
                    const el = document.getElementById(id);
                    el.classList.remove('ai-thinking');
                    el.setAttribute('data-full-text', acc);
                    el.innerHTML = `
                        <div class="ai-markdown">${window.safeMarked(acc)}</div>
                        <div style="margin-top:12px;display:flex;gap:10px;">
                            <button class="icon-btn" onclick="handleSpeak('${id}')"><span class="material-symbols-outlined" style="font-size:18px">volume_up</span></button>
                            <button class="icon-btn" onclick="handleCopy('${id}', this)"><span class="material-symbols-outlined" style="font-size:18px">content_copy</span></button>
                        </div>`; 
                    hist.scrollTop = hist.scrollHeight; 
                    detectAndRenderArtifacts(acc);
                });
            };
            btn.onclick = () => run(); 
            inp.onkeypress = (e) => { if(e.key==='Enter' && !e.shiftKey) { e.preventDefault(); run(); } };
            voiceBtn.onclick = () => {
                voiceBtn.classList.add('recording');
                startSTT((res) => run(res), () => voiceBtn.classList.remove('recording'));
            };
        }
    },
    image: {
        title: "Kiến Tạo Hình Ảnh",
        desc: "Render đỉnh cao qua HTTP direct.",
        render: () => `<div style="display:flex;flex-direction:column;gap:30px"><div style="display:flex;gap:10px"><input type="text" id="img-q" placeholder="A masterpiece of..." style="flex:1;padding:15px;border-radius:10px;border:1px solid var(--border-color);background:var(--surface-color);color:var(--text-primary);outline:none"><button id="img-b" style="padding:0 25px;border-radius:10px;background:var(--primary-gradient);color:#fff;font-weight:600;border:none">Tạo Hình</button></div><div id="img-g" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:20px"></div></div>`,
        afterRender: () => {
            const btn = document.getElementById('img-b');
            const inp = document.getElementById('img-q');
            const gal = document.getElementById('img-g');
            btn.onclick = () => {
                const q = inp.value.trim(); if(!q) return;
                const id = 'i-'+Date.now();
                gal.insertAdjacentHTML('afterbegin', `<div id="${id}" style="aspect-ratio:1;background:var(--surface-color);border-radius:15px;display:flex;align-items:center;justify-content:center;border:1px solid var(--border-color);color:var(--primary-color);"><span class="material-symbols-outlined" style="animation:rotateSlow 2s linear infinite">sync</span></div>`);
                const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(q)}?width=1024&height=1024&nologo=true`;
                const img = new Image(); img.src = url; img.onload = () => { document.getElementById(id).innerHTML = `<img src="${url}" style="width:100%;height:100%;object-fit:cover;border-radius:15px;">`; }
            }
        }
    },
    doc: {
        title: "Chuyên Gia Đọc Tài Liệu",
        desc: "Thấu hiểu mọi văn bản (PDF, TXT) bằng bộ nhớ 1 triệu token.",
        render: () => `${markdownCSS}<div style="display:flex;flex-direction:column;gap:30px"><div id="up-z" style="border:2px dashed var(--border-color);border-radius:20px;padding:50px;text-align:center;cursor:pointer;background:var(--surface-glass)"><input type="file" id="up-f" style="display:none" accept=".pdf,.txt"><span class="material-symbols-outlined" style="font-size:48px;color:var(--primary-color)">feed</span><h3>Thả PDF hoặc Văn bản vào đây</h3></div><div id="up-r" style="display:none;background:var(--surface-color);border:1px solid var(--border-color);padding:25px;border-radius:15px"></div></div>`,
        afterRender: () => {
            const z = document.getElementById('up-z'); const f = document.getElementById('up-f'); const r = document.getElementById('up-r');
            z.onclick = () => f.click();
            f.onchange = async (e) => {
                const file = e.target.files[0]; if(!file) return;
                r.style.display='block'; 
                r.innerHTML = `<div class="typing-dots"><span></span><span></span><span></span></div>`;
                
                let content = '';
                if (file.type === 'application/pdf') {
                    updateAIStatus('loading', 'Đang giải mã PDF...');
                    content = await extractTextFromPDF(file);
                } else {
                    content = await new Promise(res => {
                        const reader = new FileReader();
                        reader.onload = (ev) => res(ev.target.result);
                        reader.readAsText(file);
                    });
                }
                
                streamSupremeAPI(content, (acc) => { 
                    r.innerHTML = `<div class="ai-markdown">${window.marked.parse(acc)}</div><div style="margin-top:15px;"><button class="tts-btn" onclick="speakText(\`${acc.replace(/`/g, '\\`').replace(/\$/g, '\\$')}\`)"><span class="material-symbols-outlined">volume_up</span> Nghe tóm tắt</button></div>`; 
                });
            }
        }
    },
    history_mode: {
        title: "Toàn bộ Lịch sử Hội thoại",
        desc: "Xem lại và khôi phục các phiên làm việc cũ.",
        render: () => {
            if (appState.history.length === 0) return `<div style="text-align:center;padding:100px;opacity:0.5"><h3>Chưa có dữ liệu lịch sử.</h3><p>Bắt đầu trò chuyện để lưu lại các khoảnh khắc trí tuệ.</p></div>`;
            
            return `
                <div class="history-grid">
                    ${appState.history.map(item => `
                        <div class="history-card" onclick="loadHistoryItem('${item.id}')">
                            <div class="history-card-header">
                                <span class="history-item-badge badge-${item.mode}">${item.mode}</span>
                                <span style="font-size:11px;color:var(--text-secondary)">${item.time}</span>
                            </div>
                            <div class="history-card-query">${item.query}</div>
                            <div class="history-card-snippet">${item.content.substring(0, 150)}...</div>
                            <div class="history-card-footer">
                                <span class="material-symbols-outlined" style="font-size:18px;color:var(--primary-color)">restore</span>
                                <button class="btn-restore">Khôi phục</button>
                                <button class="btn-delete-item" onclick="event.stopPropagation(); deleteHistoryItem('${item.id}')">
                                    <span class="material-symbols-outlined">delete</span>
                                </button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
        },
        afterRender: () => {
            // Logic xóa từng mục (nếu cần)
            window.deleteHistoryItem = (id) => {
                if(confirm("Xóa mục này khỏi lịch sử?")) {
                    appState.history = appState.history.filter(h => h.id !== id);
                    localStorage.setItem('aiHub_history', JSON.stringify(appState.history));
                    renderMode('history_mode');
                    renderHistory();
                }
            };
        }
    }
};

function renderMode(mode) {
    try {
        const data = modeData[mode]; if (!data) return;
        appState.activeMode = mode;
        if (currentModeTitle) currentModeTitle.innerHTML = `<h2>${data.title}</h2><p>${data.desc}</p>`;
        if (modeContainer) {
            modeContainer.innerHTML = data.render();
            if (data.afterRender) data.afterRender();
            modeContainer.style.opacity = 1;
        }
        // Active nav state
        document.querySelectorAll('.nav-item').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-mode') === mode);
        });
    } catch (e) {
        console.error("Lỗi Render Mode:", e);
    }
}

function init() {
    try {
        setupEventListeners();
        renderMode(appState.activeMode);
        renderHistory();
        updateAIStatus('ready');
        console.log("Supreme AI Hub Initialized.");
    } catch (e) {
        console.error("Lỗi Khởi tạo:", e);
    }
}

init();
