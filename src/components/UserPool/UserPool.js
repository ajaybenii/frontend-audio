import {CognitoUserPool} from 'amazon-cognito-identity-js';

const poolData = {
  UserPoolId: 'us-east-1_1ZqLwNz3R',
  ClientId: '77io1oa4eti0kli76770d6tr9d',
};

export default new CognitoUserPool(poolData);
