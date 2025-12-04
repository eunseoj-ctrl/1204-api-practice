import './style.css'

// API Key 상태 확인
const API_KEY = import.meta.env.VITE_OPENAI_API_KEY;
let apiKeyStatus = 'checking';
let chatHistory = []; // 대화 맥락을 유지하기 위한 히스토리

// API Key 상태 확인 함수
async function checkApiKey() {
  if (!API_KEY) {
    apiKeyStatus = 'missing';
    updateApiKeyStatus();
    return;
  }

  try {
    const response = await fetch('https://api.openai.com/v1/models', {
      headers: {
        'Authorization': `Bearer ${API_KEY}`
      }
    });

    if (response.ok) {
      apiKeyStatus = 'valid';
    } else {
      apiKeyStatus = 'invalid';
    }
  } catch (error) {
    apiKeyStatus = 'error';
  }
  
  updateApiKeyStatus();
}

// API Key 상태 UI 업데이트
function updateApiKeyStatus() {
  const statusElement = document.getElementById('api-key-status');
  if (!statusElement) return;

  const statusConfig = {
    'checking': { text: 'API Key 확인 중...', color: '#FFD700' },
    'valid': { text: '✓ API Key 정상 작동', color: '#4CAF50' },
    'invalid': { text: '✗ API Key 유효하지 않음', color: '#F44336' },
    'missing': { text: '✗ API Key가 설정되지 않음', color: '#F44336' },
    'error': { text: '✗ API Key 확인 중 오류 발생', color: '#F44336' }
  };

  const config = statusConfig[apiKeyStatus] || statusConfig['error'];
  statusElement.textContent = config.text;
  statusElement.style.color = config.color;
}

// 초기 UI 렌더링
function renderApp() {
  document.querySelector('#app').innerHTML = `
    <div class="container">
      <div id="api-key-status" class="api-status">API Key 확인 중...</div>
      
      <div class="chat-container">
        <h1>🍽️ 저녁 메뉴 추천 챗봇</h1>
        
        <div id="chat-messages" class="chat-messages"></div>
        
        <div class="chat-input-container">
          <input 
            type="text" 
            id="user-input" 
            class="chat-input" 
            placeholder="오늘 저녁 뭐 먹을까요? (예: 한식 추천해줘)"
            disabled
          />
          <button id="send-button" class="send-button" disabled>전송</button>
        </div>
      </div>
    </div>
  `;

  // 이벤트 리스너 설정
  const userInput = document.getElementById('user-input');
  const sendButton = document.getElementById('send-button');

  sendButton.addEventListener('click', handleSendMessage);
  userInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  });

  // API Key 확인 후 입력 활성화
  checkApiKey().then(() => {
    if (apiKeyStatus === 'valid') {
      userInput.disabled = false;
      sendButton.disabled = false;
      userInput.focus();
    }
  });
}

// 메시지 전송 처리
async function handleSendMessage() {
  const userInput = document.getElementById('user-input');
  const message = userInput.value.trim();

  if (!message || apiKeyStatus !== 'valid') return;

  // 사용자 메시지 표시
  addMessageToChat('user', message);
  userInput.value = '';
  userInput.disabled = true;
  document.getElementById('send-button').disabled = true;

  // 로딩 메시지 표시
  const loadingId = addMessageToChat('assistant', '생각 중...', true);

  try {
    // chatHistory에 사용자 메시지 추가
    chatHistory.push({
      role: 'user',
      content: message
    });

    // OpenAI API 호출
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: '당신은 친절한 저녁 메뉴 추천 챗봇입니다. 사용자의 취향과 상황을 고려하여 맛있고 다양한 저녁 메뉴를 추천해주세요. 대화 맥락을 유지하며 자연스럽게 대화하세요.'
          },
          ...chatHistory // 이전 대화 내역 포함
        ],
        temperature: 0.7,
        max_tokens: 500
      })
    });

    if (!response.ok) {
      throw new Error(`API 오류: ${response.status}`);
    }

    const data = await response.json();
    const assistantMessage = data.choices[0].message.content;

    // chatHistory에 어시스턴트 응답 추가
    chatHistory.push({
      role: 'assistant',
      content: assistantMessage
    });

    // 로딩 메시지 제거하고 실제 응답 표시
    removeMessage(loadingId);
    addMessageToChat('assistant', assistantMessage);

  } catch (error) {
    console.error('오류:', error);
    removeMessage(loadingId);
    addMessageToChat('assistant', `죄송합니다. 오류가 발생했습니다: ${error.message}`);
  } finally {
    userInput.disabled = false;
    document.getElementById('send-button').disabled = false;
    userInput.focus();
  }
}

// 채팅 메시지 추가
function addMessageToChat(role, content, isTemporary = false) {
  const chatMessages = document.getElementById('chat-messages');
  const messageId = isTemporary ? `temp-${Date.now()}` : null;
  
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${role}-message`;
  if (messageId) {
    messageDiv.id = messageId;
  }
  
  messageDiv.innerHTML = `
    <div class="message-content">${escapeHtml(content)}</div>
    <div class="message-time">${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</div>
  `;
  
  chatMessages.appendChild(messageDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  
  return messageId;
}

// 임시 메시지 제거
function removeMessage(messageId) {
  const message = document.getElementById(messageId);
  if (message) {
    message.remove();
  }
}

// HTML 이스케이프
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 앱 초기화
renderApp();
