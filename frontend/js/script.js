document.addEventListener('DOMContentLoaded', () => {
    const authScreen = document.getElementById('authScreen');
    const chatScreen = document.getElementById('chatScreen');
    const sidebar = document.getElementById('sidebar');
    const chatContainer = document.getElementById('chatContainer');
    const chatList = document.getElementById('chatList');
    const userInput = document.getElementById('userInput');
    
    let token = localStorage.getItem('token');
    let currentChatId = null;

    document.getElementById('signupBtn').addEventListener('click', async () => {
        const res = await fetch('/api/auth/signup', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ username: document.getElementById('username').value, password: document.getElementById('password').value })
        });
        const data = await res.json();
        alert(data.error ? data.error : 'Signup successful! Please login.');
    });

    document.getElementById('loginBtn').addEventListener('click', async () => {
        const res = await fetch('/api/auth/login', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ username: document.getElementById('username').value, password: document.getElementById('password').value })
        });
        const data = await res.json();
        if (data.token) {
            localStorage.setItem('token', data.token);
            token = data.token;
            initChatApp();
        } else { document.getElementById('authError').innerText = data.error; }
    });

    document.getElementById('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem('token'); location.reload();
    });

    function initChatApp() {
        authScreen.style.display = 'none';
        chatScreen.style.display = 'flex';
        sidebar.style.display = 'flex';
        loadAllChats();
    }

    if (token) initChatApp();

    async function loadAllChats() {
        const res = await fetch('/api/chats', { headers: { 'Authorization': `Bearer ${token}` } });
        const chats = await res.json();
        chatList.innerHTML = '';
        chats.forEach(chat => {
            const div = document.createElement('div');
            div.className = 'chat-item';
            div.innerText = chat.title;
            div.onclick = () => loadChat(chat._id);
            chatList.appendChild(div);
        });
    }

    document.getElementById('newChatBtn').addEventListener('click', async () => {
        const res = await fetch('/api/chats', { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } });
        const newChat = await res.json();
        loadAllChats();
        loadChat(newChat._id);
    });

    async function loadChat(id) {
        currentChatId = id;
        chatContainer.innerHTML = '';
        const res = await fetch(`/api/chats/${id}`, { headers: { 'Authorization': `Bearer ${token}` } });
        const messages = await res.json();
        messages.forEach(msg => appendMessage(msg.role === 'user' ? 'user' : 'assistant', msg.content));
    }

    function appendMessage(sender, text) {
        const messageDiv = document.createElement('div');
        messageDiv.classList.add('message', sender === 'user' ? 'user-message' : 'assistant-message');
        const avatar = document.createElement('div');
        avatar.classList.add('avatar');
        avatar.innerText = sender === 'user' ? '👤' : '🤖';
        const bubble = document.createElement('div');
        bubble.classList.add('message-content');
        bubble.innerText = text;
        messageDiv.appendChild(avatar);
        messageDiv.appendChild(bubble);
        chatContainer.appendChild(messageDiv);
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }

    document.getElementById('sendBtn').addEventListener('click', async () => {
        const message = userInput.value.trim();
        if (!message || !currentChatId) return;
        
        appendMessage('user', message);
        userInput.value = '';
        
        try {
            const res = await fetch(`/api/chats/${currentChatId}/message`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ message })
            });
            const data = await res.json();
            
            // ✅ SAHI FIX: Backend se jo bhi format aaye, usko handle karein
            let botReply = null;
            
            if (data.reply) {
                botReply = data.reply;
            } else if (data.text) {
                botReply = data.text;
            } else if (data.messages && data.messages.length > 0) {
                const lastMsg = data.messages[data.messages.length - 1];
                botReply = lastMsg.content;
            }

            if (botReply) {
                appendMessage('assistant', botReply);
                if(data.title) loadAllChats(); 
            } else {
                appendMessage('assistant', 'Error: Data format galhat hai.');
            }
        } catch (error) {
            appendMessage('assistant', 'Server connection failed.');
        }
    });

    userInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') document.getElementById('sendBtn').click();
    });
});