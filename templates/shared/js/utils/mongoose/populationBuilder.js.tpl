"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.populationBuilder = populationBuilder;
const _constants_1 = require("@constants");
const app_error_class_1 = require("./app-error.class");
function buildPopulate(fieldSplit, basePopulate, fieldsPop) {
    const [current, ...rest] = fieldSplit;
    let baseObject = basePopulate.find((p) => p.path === current);
    if (!baseObject) {
        baseObject = { path: current, populate: [] };
        basePopulate.push(baseObject);
    }
    if (rest.length > 0) {
        buildPopulate(rest, baseObject.populate || [], fieldsPop?.[rest[0]]);
    }
    else if (typeof fieldsPop?.[current] === 'object') {
        for (const key in fieldsPop?.[current]) {
            buildPopulate([key], baseObject.populate || [], fieldsPop[current][key]);
        }
    }
    else if (fieldsPop?.[current] === 'true' || fieldsPop?.[current] === true) {
        baseObject.populate = undefined;
    }
}
function populationBuilder(fieldsPop) {
    const populate = [];
    if (!fieldsPop)
        return populate;
    function processFieldsPop(fields, basePath = [], depth = 0) {
        if (depth > 3) {
            throw new app_error_class_1.AppError(_constants_1.MESSAGES.SECURITY.TOO_MANY_NESTED_FIELDS, 400);
        }
        for (const key in fields) {
            if (typeof fields[key] === 'object' && fields[key] !== null) {
                processFieldsPop(fields[key], [...basePath, key], depth + 1);
            }
            else {
                buildPopulate([...basePath, key], populate, fieldsPop);
            }
        }
    }
    processFieldsPop(fieldsPop);
    return populate;
}
