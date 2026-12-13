package com.corporate.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Demonstrates: Spring WebMvcConfigurer implementation registering backend role enforcement. */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final RoleAuthInterceptor roleAuthInterceptor;

    public WebConfig(RoleAuthInterceptor roleAuthInterceptor) {
        this.roleAuthInterceptor = roleAuthInterceptor;
    }

    // @Override: registers RoleAuthInterceptor across all /api/** routes
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this.roleAuthInterceptor)
                .addPathPatterns("/api/**");
    }

    // @Override: forwards clean page routes like /admin to static HTML pages
    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addViewController("/admin").setViewName("forward:/admin.html");
        registry.addViewController("/admin/").setViewName("forward:/admin.html");
        registry.addViewController("/favicon.ico").setViewName("forward:/favicon.svg");
    }
}
