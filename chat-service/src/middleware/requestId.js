import crypto from 'node:crypto';

const requestId = (req, res, next) => {
    const incoming = req.header('X-Request-Id');
    const id = incoming && /^[A-Za-z0-9._:-]{1,128}$/.test(incoming)
        ? incoming
        : crypto.randomUUID();

    req.requestId = id;
    res.setHeader('X-Request-Id', id);
    next();
};

export default requestId;
