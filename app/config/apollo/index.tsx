import { ApolloClient, InMemoryCache, HttpLink, ApolloLink } from '@apollo/client'
import { RetryLink } from '@apollo/client/link/retry'
import { SetContextLink } from '@apollo/client/link/context'
import tokenService from '@/services/token'

const httpLink = new HttpLink({
    uri: `${process.env.EXPO_PUBLIC_BACKEND_URL}/graphql`
})

const authLink = new SetContextLink(async (prevContext, operation) => {
    const storageToken = await tokenService.get()

    return {
        headers: {
            ...prevContext.headers,
            authorization: storageToken ? `Bearer ${storageToken}` : ''
        }
    }
})

const retryLink = new RetryLink({
    attempts: {
        max: 3,
        retryIf: (error, _operation) => !!error
    },
    delay: {
        initial: 300,
        max: 2000,
        jitter: true
    }
})

const link = ApolloLink.from([retryLink, authLink, httpLink])

const apolloClient = new ApolloClient({
    link,
    cache: new InMemoryCache(),
    defaultOptions: {
        watchQuery: {
            fetchPolicy: 'no-cache',
            errorPolicy: 'all'
        },
        query: {
            fetchPolicy: 'no-cache',
            errorPolicy: 'all'
        },
        mutate: {
            fetchPolicy: 'no-cache',
            errorPolicy: 'all'
        }
    }
})

export const MUTATE = apolloClient.mutate
export const QUERY = apolloClient.query
export default apolloClient
