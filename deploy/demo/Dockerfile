FROM nginx:1.31.3
COPY nginx.conf /etc/nginx/nginx.conf
COPY site/ /srv/
USER nginx
EXPOSE 8080
ENTRYPOINT ["nginx", "-g", "daemon off;"]
