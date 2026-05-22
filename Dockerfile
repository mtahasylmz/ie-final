FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY midterm_practice.html /usr/share/nginx/html/index.html
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
