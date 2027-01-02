package com.computercenter;

import com.computercenter.config.LegacyDataMigrator;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;

import java.awt.*;
import java.awt.image.BufferedImage;
import java.net.URI;

@SpringBootApplication
public class ComputerCenterApplication {

    private final ConfigurableApplicationContext context;
    private final Environment env;

    public ComputerCenterApplication(ConfigurableApplicationContext context, Environment env) {
        this.context = context;
        this.env = env;
    }

    public static void main(String[] args) {
        LegacyDataMigrator.migrateIfNeeded(args);
        new SpringApplicationBuilder(ComputerCenterApplication.class)
                .headless(false)
                .run(args);
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onReady() {
        String port = env.getProperty("local.server.port", env.getProperty("server.port", "9090"));
        if ("9098".equals(port)) {
            return; // Skip UI launch during automated tests
        }

        String url = "http://localhost:" + port;
        openBrowser(url);
        setupTrayIcon(url);
    }

    private void openBrowser(String url) {
        try {
            if (Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
                Desktop.getDesktop().browse(new URI(url));
            } else {
                Runtime.getRuntime().exec(new String[]{"rundll32", "url.dll,FileProtocolHandler", url});
            }
        } catch (Exception ignored) {
        }
    }

    private void setupTrayIcon(String url) {
        if (!SystemTray.isSupported()) {
            return;
        }
        try {
            SystemTray tray = SystemTray.getSystemTray();
            Image image = createTrayImage();

            PopupMenu popup = new PopupMenu();
            MenuItem openItem = new MenuItem("Open Computer Center");
            openItem.addActionListener(e -> openBrowser(url));

            MenuItem exitItem = new MenuItem("Exit");
            exitItem.addActionListener(e -> {
                int code = SpringApplication.exit(context, () -> 0);
                System.exit(code);
            });

            popup.add(openItem);
            popup.addSeparator();
            popup.add(exitItem);

            TrayIcon trayIcon = new TrayIcon(image, "Computer Center Manager", popup);
            trayIcon.setImageAutoSize(true);
            trayIcon.addActionListener(e -> openBrowser(url));
            tray.add(trayIcon);
        } catch (Exception ignored) {
        }
    }

    private Image createTrayImage() {
        BufferedImage img = new BufferedImage(32, 32, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = img.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(new Color(37, 99, 235));
        g.fillRoundRect(0, 0, 32, 32, 8, 8);
        g.setColor(Color.WHITE);
        g.setFont(new Font("Segoe UI", Font.BOLD, 15));
        g.drawString("CC", 5, 22);
        g.dispose();
        return img;
    }
}
