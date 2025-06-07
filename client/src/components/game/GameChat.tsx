import { useState, useRef, useEffect } from 'react';

interface ChatMessage {
  id: number;
  message: string;
  playerUsername: string;
  timestamp: Date;
}

interface GameChatProps {
  messages: ChatMessage[];
  onSendMessage: (message: string) => void;
  currentPlayerName: string;
}

export function GameChat({ messages, onSendMessage, currentPlayerName }: GameChatProps) {
  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = () => {
    if (inputMessage.trim()) {
      onSendMessage(inputMessage);
      setInputMessage('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  const getPlayerColor = (username: string) => {
    if (username === currentPlayerName) return 'text-game-primary';
    
    // Simple hash-based color assignment
    const colors = ['text-game-success', 'text-game-warning', 'text-purple-400', 'text-pink-400', 'text-cyan-400'];
    const hash = username.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0);
    return colors[Math.abs(hash) % colors.length];
  };

  return (
    <div className="flex-1 flex flex-col p-6">
      <h3 className="text-md font-semibold mb-3 flex items-center">
        <i className="fas fa-comments mr-2 text-game-primary"></i>
        Game Chat
      </h3>
      
      <div className="flex-1 bg-gray-800 rounded-lg p-3 mb-3 overflow-y-auto max-h-64">
        <div className="space-y-2 text-sm">
          {messages.length === 0 ? (
            <div className="text-gray-500 text-center py-4">
              No messages yet. Start chatting!
            </div>
          ) : (
            messages.map((msg, index) => (
              <div key={`message-${index}`} className="text-gray-400">
                <span className={`font-semibold ${getPlayerColor(msg.playerUsername)}`}>
                  {msg.playerUsername === currentPlayerName ? 'You' : msg.playerUsername}:
                </span>{' '}
                {msg.message}
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>
      
      <div className="flex space-x-2">
        <input
          type="text"
          placeholder="Type a message..."
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          onKeyPress={handleKeyPress}
          className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-game-primary"
          maxLength={200}
        />
        <button
          onClick={handleSendMessage}
          disabled={!inputMessage.trim()}
          className="bg-game-primary hover:bg-indigo-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg transition-colors"
        >
          <i className="fas fa-paper-plane"></i>
        </button>
      </div>
    </div>
  );
}
