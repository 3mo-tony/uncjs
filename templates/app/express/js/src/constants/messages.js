"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GENERAL_ERROR = exports.AUTH = exports.SECURITY = void 0;
exports.notFound = notFound;
exports.alreadyExists = alreadyExists;
exports.invalid = invalid;
function notFound(name) {
    return `${name} not found`;
}
function alreadyExists(name) {
    return `${name} already exists`;
}
function invalid(name) {
    return `${name} is invalid`;
}
exports.SECURITY = {
    TOO_MANY_NESTED_FIELDS: 'Denied, too many nested fields for the population'
};
exports.AUTH = {
    EXPIRED_TOKEN: 'Your token has expired!',
    BAD_TOKEN: 'Invalid token, please login again',
    NO_TOKEN_PROVIDED: 'No token provided'
};
exports.GENERAL_ERROR = {
    INTERNAL_SERVER_ERROR: 'Something went wrong. Please try again later.'
};
