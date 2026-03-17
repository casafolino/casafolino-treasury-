import jwt from 'jsonwebtoken';

export const authMiddleware = (req, res, next) => {
    // Escludere health e rotte pubbliche se necessario
    if (req.path === '/api/health' || req.path.startsWith('/api/auth')) {
        return next();
    }

    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(401).json({ error: 'Autenticazione richiesta' });
    }

    const token = authHeader.split(' ')[1];
    const jwtSecret = process.env.JWT_SECRET || 'fallback_treasury_secret';

    jwt.verify(token, jwtSecret, (err, decoded) => {
        if (err) {
            return res.status(403).json({ error: 'Token non valido o scaduto' });
        }
        
        req.user = decoded; // Salva le info dell'utente nella request
        next();
    });
};
