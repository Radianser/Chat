import { useEffect, useState, useRef } from 'react';
import { useSocket } from '@socket/SocketContext';
import { useChatStore } from '@src/stores/chat/chatStore.ts';
import { useUserStore } from '@src/stores/user/userStore';

export default function ChatInputs() {
    const currentChat = useChatStore((store) => store.state.currentChat);
    const currentUser = useUserStore((state) => state.state);
    const socket = useSocket();
    const [message, setMessage] = useState('');
    const debounce = useRef<boolean>(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const isMobile = window.matchMedia('(pointer: coarse)').matches;
    // coarse - грубый
    // fine - точный

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            const scrollHeight = textareaRef.current.scrollHeight;
            textareaRef.current.style.height = `${Math.min(scrollHeight, 100)}px`;
        }
    }, [message]);

    const sendMessageOnEnter = (e: React.KeyboardEvent) => {
        if (isMobile) return; 
        if (e.code === 'Enter' && !e.shiftKey && !e.altKey && !e.ctrlKey) {
            e.preventDefault();
            sendMessage();
        }
    }

    function handleInput(e: React.ChangeEvent<HTMLTextAreaElement>) {
        setMessage(() => e.target.value);

        if (!socket || debounce.current) return;

        debounce.current = true;
        socket.emit('user_typing', {
            userId: currentUser.id,
            userName: currentUser.name,
            chatId: currentChat._id,
        });

        setTimeout(() => {
            debounce.current = false;
        }, 2000);
    }

    function sendMessage() {
        if (!message.trim() || !socket) {
            setMessage(() => '');
            return;
        }

        socket.emit('send_new_message', {
            conversationId: currentChat._id,
            senderId: currentUser.id,
            participants: Object.keys(currentChat.chatUsers).map(id => Number(id)),
            chatUsers: currentChat.chatUsers,
            type: 'text',
            text: message,
            status: 'sent',
            createdAt: new Date()
        });

        setMessage(() => '');
    }

    return (
        <div className="chat-inputs-wrapper">
            <div className="custom-input">
                <textarea
                    enterKeyHint="enter"
                    ref={textareaRef}
                    value={message}
                    onChange={(e) => handleInput(e)}
                    onKeyDown={(e) => sendMessageOnEnter(e)}
                    rows={1}
                    className="chat-textarea"
                    placeholder="Write a message!"
                />
                <button 
                    onClick={() => sendMessage()} 
                    className="sendMessageButton"
                >→</button>
            </div>
        </div>
    );
}