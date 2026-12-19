update public.products set description = 'Golden fried chicken and sauce in a soft bun.'
where id = 'burger' and description = 'Golden fried chicken, crisp lettuce and sauce in a soft bun.'
returning name, description, price;
