import swaggerAutogen from 'swagger-autogen';
const doc = {
    info: {
        title: 'Mon API Express',
        version: '1.0.0',
    },
    host: 'localhost:3000',
};
const outputFile = './swagger-output.json';
const routes = ['./main.ts'];
swaggerAutogen()(outputFile, routes, doc);
//# sourceMappingURL=swagger.js.map