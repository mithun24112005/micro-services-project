import mongoose from "mongoose";
import argon2 from "argon2";

const userSchema = new mongoose.Schema(
    {
        username: {
        type: String,
        required: true,
        unique: true,
        trim:true
        },
        email: {
        type: String,
        required: true,
        unique: true,
        trim:true,
        lowercase: true
        },
        password: {
        type: String,
        required: true,
        trim:true
        },
        createdAt: {
        type: Date,
        default: Date.now
        }
    },
    {
        timestamps: true
    }
);

userSchema.pre("save", async function () {
    if (!this.isModified("password")) {
        return;
    }

    this.password = await argon2.hash(this.password);
});

userSchema.methods.comparePassword = async function (candidatePassword) { // this function is called to compare a candidate password with the hashed password stored in the database
    try {
        return await argon2.verify(this.password, candidatePassword);
    } catch (error) {
        throw error;
    }
};

userSchema.index({username:'text', email:'text'});

const User = mongoose.model("User", userSchema);

export default User;