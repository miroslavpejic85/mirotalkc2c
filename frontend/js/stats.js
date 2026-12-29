'use strict';

const umami = true;

// https://github.com/mikecao/umami

if (!umami) {
    console.warn('Umami is disabled');
} else {
    const script = document.createElement('script');
    script.setAttribute('async', '');
    script.setAttribute('src', 'https://stats.mirotalk.com/script.js');
    script.setAttribute('data-website-id', '5624a0f0-8c0c-499f-92be-0fac9d653a77');
    // Never send the query string: it holds the room and the user name
    script.setAttribute('data-exclude-search', 'true');
    document.head.appendChild(script);
}
