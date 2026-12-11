import { useEffect } from 'react';

export default function Game() {
    useEffect(() => {
        document.getElementById('premise')?.remove();
    }, []);

    return <p>Your ex is a pixel monster. Beat it before you text it.</p>;
}
