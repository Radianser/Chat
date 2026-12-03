import React, { useState, useRef, useEffect } from 'react';
import { useSocket } from '@socket/SocketContext';
import { useChatStore } from '@src/stores/chat/chatStore.ts';
import { useUserStore } from '@src/stores/user/userStore';
import SentMarkIcon from '@assets/checkMark.svg?react';
import SeenMarkIcon from '@assets/doneMark.svg?react';

export default function ChatDirect({ isMessagesLoading, scrollToBottom, isAtBottom }: {
    isMessagesLoading: boolean,
    scrollToBottom: () => void,
    isAtBottom: () => boolean
}) {
    const currentUser = useUserStore((state) => state.state);
    const currentChat = useChatStore((store) => store.state.currentChat);
    const currentChatMessages = useChatStore((store) => store.state.currentChatMessages);
    const defaultChatImg = useChatStore(store => store.state.defaultChatImg);
    const socket = useSocket();
    const [editingMessage, setEditingMessage] = useState<Record<string, any>>({
        id: '',
        text: '',
        isEditing: false
    });
    const initialMessageText = useRef('');

    if (isMessagesLoading) return null;

    if (!currentChatMessages.length && !isMessagesLoading) {
        return (
            <div className='no-messages-wrapper'>
                <div className='no-messages-text'>There are no messages yet</div>
            </div>
        );
    }

    const updateMessageOnEnter = (e: React.KeyboardEvent, message: Record<string, any>) => {
        if (e.code === 'Enter' && !e.shiftKey && !e.altKey && !e.ctrlKey) {
            e.preventDefault();
            
            if (initialMessageText.current.trim() !== editingMessage.text.trim()) {
                socket?.emit('update_message', {
                    ...message,
                    text: editingMessage.text
                });
            }

            setEditingMessage({
                id: '',
                text: '',
                isEditing: false
            });
            
            initialMessageText.current = '';
        }
    }

    const updateMessage = (message: Record<string, any>) => {
        if (initialMessageText.current.trim() !== editingMessage.text.trim()) {
            socket?.emit('update_message', {
                ...message,
                text: editingMessage.text
            });
        }

        setEditingMessage({
            id: '',
            text: '',
            isEditing: false
        });

        initialMessageText.current = '';
    }

    const handleClick = (message: Record<string, any>) => {
        setEditingMessage({
            id: message._id,
            text: message.text,
            isEditing: true
        });

        if (isAtBottom()) scrollToBottom();
    }
    
    return (
        <>
            {currentChatMessages.map((message:any, index:number) => {
                let messageDateCurrent = (new Date(message.createdAt)).toLocaleDateString('en-EN', { day: '2-digit', month: 'long' });
                let messageDatePrev = (new Date(currentChatMessages[index - 1]?.createdAt)).toLocaleDateString('en-EN', { day: '2-digit', month: 'long' });
                let messageDateHTML = messageDatePrev != messageDateCurrent
                    ?   <div className="message date" key={`date-${message._id}`}>
                            {messageDateCurrent}
                        </div>
                    :   ''

                let date = new Date(message.createdAt);
                let messageHTML = message.senderId == currentUser.id
                    ?   <div
                            className={
                                currentChatMessages[index - 1]?.senderId != message.senderId || messageDatePrev != messageDateCurrent
                                    ?   "message right-side"
                                    :   "message right-side rounded"
                            }
                        >
                            <div>
                                {
                                    editingMessage.isEditing && editingMessage.id == message._id
                                        ?   <MessageEditor
                                                editingMessage={editingMessage}
                                                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditingMessage((prev: Record<string, any>) => ({
                                                        ...prev,
                                                        text: e.target.value
                                                    }))
                                                }
                                                onFocus={(e: React.FocusEvent<HTMLTextAreaElement>) => initialMessageText.current = e.target.value}
                                                onBlur={() => updateMessage(message)}
                                                onKeyUp={(e: React.KeyboardEvent) => updateMessageOnEnter(e, message)}
                                            />
                                        :   <div
                                                onClick={() => handleClick(message)}
                                            >
                                                {message.text}
                                            </div>
                                }
                                <div className='message-info'>
                                    {
                                        new Date(message.updatedAt).toISOString().split('.')[0] === new Date(message.createdAt).toISOString().split('.')[0]
                                            ?   ''
                                            :   <div>edited</div>
                                    }
                                    <div>{date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</div>
                                    {
                                        message.status === 'sent'
                                            ?   <SentMarkIcon className="chat-list-seen-mark status-mark" />
                                            :   <SeenMarkIcon className="chat-list-sent-mark status-mark" />
                                    }
                                </div>
                            </div>
                            {
                                currentChatMessages[index - 1]?.senderId != message.senderId || messageDatePrev != messageDateCurrent
                                    ?   <img src={currentUser.img
                                            ?   currentUser.img
                                            :   defaultChatImg} alt=""
                                        />
                                    :   <span style={{width: '33px'}}></span>
                            }
                        </div>
                    :   <div
                            className={
                                currentChatMessages[index - 1]?.senderId != message.senderId || messageDatePrev != messageDateCurrent
                                    ?   "message left-side"
                                    :   "message left-side rounded"
                            }
                        >
                            {
                                currentChatMessages[index - 1]?.senderId != message.senderId || messageDatePrev != messageDateCurrent
                                    ?   <img src={currentChat.chatUsers[message.senderId].img 
                                            ?   currentChat.chatUsers[message.senderId].img 
                                            :   defaultChatImg} alt="" 
                                        />
                                    :   <span style={{width: '33px'}}></span>
                            }
                            <div>
                                <div>{message.text}</div>
                                <div className='message-info'>
                                    {
                                        message.updatedAt === message.createdAt
                                            ?   ''
                                            :   <div>edited</div>
                                    }
                                    <div>{date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</div>
                                </div>
                            </div>
                        </div>

                return <React.Fragment key={message._id}>
                        {messageDateHTML}
                        {messageHTML}
                    </React.Fragment>;
            })}
        </>
    )
}

function MessageEditor({ editingMessage, onChange, onFocus, onBlur, onKeyUp }: {
    editingMessage: Record<string, any>,
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void,
    onFocus: (e: React.FocusEvent<HTMLTextAreaElement>) => void,
    onBlur: () => void,
    onKeyUp: (e: React.KeyboardEvent) => void
}) {
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        }
    }, []);

    return (
        <textarea
            ref={textareaRef}
            className='message-editing'
            defaultValue={editingMessage.text}
            onChange={(e) => {
                onChange(e);
                e.target.style.height = 'auto';
                e.target.style.height = `${e.target.scrollHeight}px`;
            }}
            onFocus={onFocus}
            onBlur={onBlur}
            onKeyUp={onKeyUp}
            autoFocus
        />
    );
}