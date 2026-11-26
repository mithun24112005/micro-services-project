import joi from 'joi';

const validateRegistration = (data) => {
    const schema = joi.object({
        username: joi.string().alphanum().min(3).max(30).required(),
        email: joi.string().email().required(),
        password: joi.string().min(6).required(),
    });
    return schema.validate(data, { abortEarly: false });
};

const validateLogin = (data) => {
    const schema = joi.object({
        email: joi.string().email().required(),
        password: joi.string().min(6).required(),
    });
    return schema.validate(data, { abortEarly: false });
};

export { validateRegistration, validateLogin };