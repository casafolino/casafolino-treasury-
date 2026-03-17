import express from 'express';
import jwt from 'jsonwebtoken';

const router = express.Router();

router.post('/login', (req, res) => {
    const { password } = req.body;
    
    // Default password 'admin' se non configurata in .env
    const validPassword = process.env.APP_PASSWORD || 'admin';
    const jwtSecret = process.env.JWT_SECRET || 'fallback_treasury_secret';

    if (password === validPassword) {
        // Token scade in 24h
        const token = jwt.sign({ role: 'admin' }, jwtSecret, { expiresIn: '24h' });
        res.json({ token, success: true });
    } else {
        res.status(401).json({ error: 'Password errata.', success: false });
    }
});

// Endpoint per verifica token rapida lato frontend al caricamento App
router.get('/verify', (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: 'No token' });
    
    const token = authHeader.split(' ')[1];
    const jwtSecret = process.env.JWT_SECRET || 'fallback_treasury_secret';

    jwt.verify(token, jwtSecret, (err, user) => {
        if (err) return res.status(403).json({ error: 'Token non valido' });
        res.json({ success: true, user });
    });
});

export default router;
