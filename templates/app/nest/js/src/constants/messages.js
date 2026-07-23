function notFound(name) {
  return `${name} not found`
}

function alreadyExists(name) {
  return `${name} already exists`
}

const SECURITY = {
  TOO_MANY_NESTED_FIELDS: 'Too many nested fields'
}

module.exports = { notFound, alreadyExists, SECURITY }
