import { Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import routes from './routes.tsx';
import { useUserStore } from '@src/stores/user/userStore';
import { useChatStore } from '@src/stores/chat/chatStore';
import './App.css';

declare global {
    interface Window {
        user?: any;
        chat?: any;
    }
}

function App() {
    const userState = useUserStore((state) => state.state);
    (window as any).user = userState;

    const chatState = useChatStore((state) => state.state);
    (window as any).chat = chatState;

    return (
        <BrowserRouter>
            <Suspense fallback={
                <div className='loader-wrapper'>
                    <span className="loader"></span>
                </div>
            }>
                <Routes>
                    {routes.map((route) => (
                        <Route 
                            key={route.path}
                            path={route.path} 
                            element={route.element} 
                        />
                    ))}
                </Routes>
            </Suspense>
        </BrowserRouter>
    );
}

export default App